import {
  WebSocketGateway,
  SubscribeMessage,
  MessageBody,
  ConnectedSocket,
  OnGatewayConnection,
  OnGatewayDisconnect,
} from '@nestjs/websockets';
import { Logger, Inject } from '@nestjs/common';
import { IncomingMessage } from 'http';
import { Socket } from 'socket.io';
import { ChatWithAdminKnowledgeUseCase } from '../../application/use-cases/chat-with-admin-knowledge.use-case';
import { ChatGatewayPort } from '../../domain/ports/chat-gateway.port';
import { FirestorePersistenceAdapter } from '../adapters/firestore-persistence.adapter';
import { SlackNotificationAdapter } from '../adapters/slack-notification.adapter';
import { TELEMETRY_PORT, TelemetryPort } from '../../domain/ports/telemetry.port';
import { RagSecurityContext } from '../../../lab/infrastructure/security/security.interceptor';
import { Server } from 'socket.io';
import { WebSocketServer } from '@nestjs/websockets';
import { verifyCaptcha } from '../guards/verify-captcha';

const SITE_ORIGIN = /^https:\/\/(www\.)?ks-infra\.dev$/;
const LOCAL_ORIGIN = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;
const SESSION_ID = /^[\w-]{1,128}$/;
const MAX_TEXT_LENGTH = 5000;
const MESSAGES_PER_MINUTE = 10;
const MINUTE_MS = 60_000;

interface ChatPayload {
  text: string;
  sessionId?: string;
  captcha?: string;
  language?: 'pl' | 'en';
}

const isOptionalString = (value: unknown): boolean => value === undefined || typeof value === 'string';

const isChatPayload = (value: unknown): value is ChatPayload => {
  const payload = value as Partial<ChatPayload> | null | undefined;
  return typeof payload?.text === 'string'
    && payload.text.trim().length > 0
    && payload.text.length <= MAX_TEXT_LENGTH
    && isOptionalString(payload.sessionId)
    && (!payload.sessionId || SESSION_ID.test(payload.sessionId))
    && isOptionalString(payload.captcha)
    && [undefined, 'pl', 'en'].includes(payload.language);
};

const isAllowedOrigin = (origin = ''): boolean =>
  SITE_ORIGIN.test(origin) || (process.env.NODE_ENV !== 'production' && LOCAL_ORIGIN.test(origin));

// The last X-Forwarded-For entry is the one Cloud Run adds, the same as Express "trust proxy" = 1 in main.ts.
const clientIp = ({ handshake }: Socket): string =>
  String(handshake.headers['x-forwarded-for'] ?? '').split(',').pop().trim() || handshake.address;

// Socket.IO's "cors" option does not cover the WebSocket transport, so the origin is checked on the handshake.
@WebSocketGateway({
  allowRequest: (req: IncomingMessage, done: (error: string | null, allowed: boolean) => void) =>
    done(null, isAllowedOrigin(req.headers.origin)),
})
export class ChatGateway implements OnGatewayConnection, OnGatewayDisconnect, ChatGatewayPort {
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger(ChatGateway.name);
  private readonly inactivityTimeouts = new Map<string, NodeJS.Timeout>();
  private readonly rateWindows = new Map<string, { count: number; resetAt: number }>();
  // Aggressive 30-second timeout to save costs since this is just a CV demo
  private readonly IDLE_TIMEOUT_MS = 30 * 1000; // 30 seconds

  constructor(
    @Inject(ChatWithAdminKnowledgeUseCase)
    private readonly chatWithAdminKnowledge: ChatWithAdminKnowledgeUseCase,
    private readonly persistence: FirestorePersistenceAdapter,
    private readonly notifier: SlackNotificationAdapter,
    @Inject(TELEMETRY_PORT) private readonly telemetry: TelemetryPort,
  ) { }

  sendMessageToClient(socketId: string, payload: { sender: string; message: string }): void {
    this.server.to(socketId).emit('messageToClient', payload);
  }

  handleConnection(client: Socket) {
    this.logger.log(`Client connected: ${client.id}`);
    this.telemetry.incrementActiveWebSockets();
    this.resetInactivityTimeout(client);
  }

  handleDisconnect(client: Socket) {
    this.logger.log(`Client disconnected: ${client.id}`);
    const timeout = this.inactivityTimeouts.get(client.id);
    if (timeout) {
      clearTimeout(timeout);
      this.inactivityTimeouts.delete(client.id);
    }
    this.telemetry.decrementActiveWebSockets();
  }

  private resetInactivityTimeout(client: Socket) {
    const existing = this.inactivityTimeouts.get(client.id);
    if (existing) {
      clearTimeout(existing);
    }

    const timeout = setTimeout(() => {
      this.logger.log(`Disconnecting idle client: ${client.id}`);
      client.emit('messageToClient', {
        sender: 'System',
        message: 'Disconnected due to inactivity. Please refresh the page to reconnect.',
      });
      client.disconnect(true);
    }, this.IDLE_TIMEOUT_MS);

    this.inactivityTimeouts.set(client.id, timeout);
  }

  private isRateLimited(ip: string): boolean {
    const now = Date.now();
    for (const [key, { resetAt }] of this.rateWindows) {
      if (resetAt > now) break;
      this.rateWindows.delete(key);
    }
    const window = this.rateWindows.get(ip) ?? { count: 0, resetAt: now + MINUTE_MS };
    window.count += 1;
    this.rateWindows.set(ip, window);
    return window.count > MESSAGES_PER_MINUTE;
  }

  @SubscribeMessage('messageToServer')
  async handleMessage(
    @MessageBody() payload: unknown,
    @ConnectedSocket() client: Socket,
  ): Promise<void> {
    this.resetInactivityTimeout(client);

    if (!isChatPayload(payload)) {
      client.emit('messageToClient', { sender: 'System', message: `Invalid message. The limit is ${MAX_TEXT_LENGTH} characters.` });
      return;
    }

    try {
      if (this.isRateLimited(clientIp(client))) {
        client.emit('messageToClient', { sender: 'System', message: 'Too many messages. Please try again in a minute.' });
        return;
      }

      const sessionId = payload.sessionId || client.id;
      const token = payload.captcha;

      if (!token && process.env.NODE_ENV === 'production') {
        this.logger.warn(`Captcha missing for socket ${client.id}`);
        client.emit('messageToClient', { sender: 'System', message: 'Missing CAPTCHA verification.' });
        return;
      }

      if (token && !(await verifyCaptcha(token))) {
        this.logger.warn(`Bot detected for socket ${client.id}`);
        client.emit('messageToClient', { sender: 'System', message: 'Suspicious activity detected.' });
        return;
      }

      // Human-in-the-loop: check if human mode is active
      const isHumanMode = await this.persistence.isHumanMode(sessionId);
      if (isHumanMode) {
        client.emit('messageToClient', { sender: 'AI', message: '[Konrad has taken over the conversation. AI is paused.]', isChunk: false });
        client.emit('streamComplete', { sender: 'AI' });
        return;
      }

      // Slack notifications
      let slackThread = await this.persistence.getThreadBySocketId(sessionId);
      this.logger.log(`Using Slack thread: ${slackThread || 'NEW'} for session: ${sessionId}`);

      if (slackThread) {
        try {
          await this.notifier.logUserMessage(slackThread, payload.text);
        } catch (err) {
          this.logger.warn(`Slack logging failed for user message: ${(err as Error).message}`);
        }
      } else {
        try {
          slackThread = await this.notifier.logConversationStart(payload.text, sessionId);
          if (slackThread) {
            await this.persistence.linkThread(slackThread, sessionId);
          }
        } catch (err) {
          this.logger.warn(`Slack start conversation logging failed: ${(err as Error).message}`);
        }
      }

      // Save user message to history
      try {
        await this.persistence.saveMessage(sessionId, 'user', payload.text);
      } catch (err) {
        this.logger.warn(`Save user message failed: ${(err as Error).message}`);
      }

      const context: RagSecurityContext = {
        userId: 'system_main_page',
        role: 'admin',
        language: payload.language || this.detectLanguage(payload.text),
      };

      const result = await this.chatWithAdminKnowledge.execute(
        { message: payload.text, sessionId },
        context,
      );

      this.telemetry.observeVectorSearchLatency(result.timings.searchMs);
      this.telemetry.observeLlmLatency(result.timings.llmMs);
      this.telemetry.incrementLlmRequests();

      // Send response as a single chunk (admin knowledge is not streaming)
      client.emit('messageToClient', { sender: 'AI', message: result.response, isChunk: true });
      client.emit('streamComplete', { sender: 'AI' });

      // Save AI response to history
      try {
        await this.persistence.saveMessage(sessionId, 'model', result.response);
      } catch (err) {
        this.logger.warn(`Save model message failed: ${(err as Error).message}`);
      }

      // Log AI response to Slack
      try {
        if (slackThread) {
          await this.notifier.logAiResponse(slackThread, result.response);
        }
      } catch (err) {
        this.logger.warn(`Slack AI response logging failed: ${(err as Error).message}`);
      }
    } catch (error) {
      this.logger.error(`Chat error for socket ${client.id}:`, (error as Error).message);
      this.logger.error(`Full stack:`, (error as Error).stack);
      this.logger.error(`Payload received: text="${payload.text?.substring(0, 50)}", sessionId=${payload.sessionId}, captcha=${!!payload.captcha}`);
      client.emit('messageToClient', { sender: 'System', message: 'Error processing your request.' });
    }
  }

  private detectLanguage(message: string): 'pl' | 'en' {
    const lower = message.toLowerCase();
    if (/[ąćęłńóśźż]/.test(lower) || /\b(jak|co|gdzie|kiedy|dlaczego|czy|jest|są|nie|tak)\b/.test(lower)) {
      return 'pl';
    }
    return 'en';
  }
}
