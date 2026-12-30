import { Controller, Global, HttpCode, INestApplication, Module, Post, UseGuards } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { ThrottlerModule } from '@nestjs/throttler';
import * as crypto from 'crypto';
import * as http from 'http';
import { AddressInfo } from 'net';
import { Logger } from 'nestjs-pino';
import * as request from 'supertest';
import { FIRESTORE_DB } from './core/firestore/firestore.provider';
import { ChatWithAdminKnowledgeUseCase } from './modules/chat/application/use-cases/chat-with-admin-knowledge.use-case';
import { TELEMETRY_PORT } from './modules/chat/domain/ports/telemetry.port';
import { FirestorePersistenceAdapter } from './modules/chat/infrastructure/adapters/firestore-persistence.adapter';
import { SlackNotificationAdapter } from './modules/chat/infrastructure/adapters/slack-notification.adapter';
import { ChatGateway } from './modules/chat/infrastructure/delivery/chat.gateway';
import { KNOWLEDGE_REPO_PORT } from './modules/knowledge/domain/ports/knowledge-repo.port';
import { LabSessionController } from './modules/lab/infrastructure/delivery/lab-session.controller';
import { SlackSignatureGuard } from './modules/slack/infrastructure/guards/slack-signature.guard';

jest.mock('firebase-admin', () => ({ firestore: {}, auth: () => ({ createCustomToken: async (uid: string) => uid }) }));

@Controller('slack')
class SlackStubController {
    @Post('events')
    @HttpCode(200)
    @UseGuards(SlackSignatureGuard)
    receive() { }
}

const firestore = { collection: () => ({ doc: () => ({ get: async () => ({ exists: false }), set: async () => undefined }) }) };

@Global()
@Module({
    imports: [ThrottlerModule.forRoot([{ ttl: 60000, limit: 10 }])],
    controllers: [LabSessionController, SlackStubController],
    providers: [
        ChatGateway,
        { provide: Logger, useValue: { log: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn() } },
        { provide: FIRESTORE_DB, useValue: firestore },
        { provide: KNOWLEDGE_REPO_PORT, useValue: {} },
        { provide: ChatWithAdminKnowledgeUseCase, useValue: {} },
        { provide: FirestorePersistenceAdapter, useValue: {} },
        { provide: SlackNotificationAdapter, useValue: {} },
        { provide: TELEMETRY_PORT, useValue: { incrementActiveWebSockets: jest.fn(), decrementActiveWebSockets: jest.fn() } },
    ],
})
class StubAppModule { }

jest.mock('./app.module', () => ({ get AppModule() { return StubAppModule; } }));

describe('bootstrap', () => {
    const originalEnv = process.env;
    let app: INestApplication;

    beforeAll(async () => {
        process.env = { ...originalEnv, PORT: '0', NODE_ENV: 'production', SLACK_SIGNING_SECRET: 'test-secret' };
        const create = jest.spyOn(NestFactory, 'create');
        await import('./main');
        app = await create.mock.results[0].value;
        while (!app.getHttpServer().listening) await new Promise((resolve) => setTimeout(resolve, 10));
    });

    afterAll(async () => {
        await app.close();
        process.env = originalEnv;
    });

    const session = async (forwardedFor: string) =>
        (await request(app.getHttpServer()).post('/api/lab/session').set('X-Forwarded-For', forwardedFor).expect(201)).body.token;

    it('derives the lab identity from the last forwarded address only', async () => {
        const token = await session('198.51.100.7');

        expect(await session('203.0.113.9, 198.51.100.7')).toBe(token);
        expect(await session('198.51.100.7, 203.0.113.9')).not.toBe(token);
    });

    it('blocks by the real client address, not by a forged entry', async () => {
        const post = (forwardedFor: string) => request(app.getHttpServer()).post('/api/lab/session').set('X-Forwarded-For', forwardedFor);

        await post('74.63.225.228').expect(410);
        await post('74.63.225.228, 198.51.100.7').expect(201);
    });

    it('verifies the Slack signature over the exact bytes received', async () => {
        const body = '{"event": {"text": "a\\/b \\u0142"}}';
        const timestamp = String(Math.floor(Date.now() / 1000));
        const sign = (content: string) => 'v0=' + crypto.createHmac('sha256', 'test-secret').update(`v0:${timestamp}:${content}`).digest('hex');
        const post = (signature: string) => request(app.getHttpServer())
            .post('/api/slack/events')
            .set({ 'Content-Type': 'application/json', 'X-Slack-Request-Timestamp': timestamp, 'X-Slack-Signature': signature })
            .send(body);

        await post(sign(body)).expect(200);
        await post(sign(JSON.stringify(JSON.parse(body)))).expect(403);
    });

    const handshake = (origin?: string) => new Promise<number>((resolve, reject) => {
        const req = http.request({
            port: (app.getHttpServer().address() as AddressInfo).port,
            path: '/socket.io/?EIO=4&transport=websocket',
            headers: {
                Connection: 'Upgrade', Upgrade: 'websocket', 'Sec-WebSocket-Version': '13',
                'Sec-WebSocket-Key': crypto.randomBytes(16).toString('base64'),
                ...(origin && { Origin: origin }),
            },
        });
        req.on('upgrade', (res, socket) => { socket.destroy(); resolve(res.statusCode); });
        req.on('response', (res) => { res.resume(); resolve(res.statusCode); });
        req.on('error', reject);
        req.end();
    });

    it('accepts WebSocket connections only from the site, plus localhost outside production', async () => {
        expect(await handshake('https://ks-infra.dev')).toBe(101);
        expect(await handshake('https://ks-infra.dev.evil.example')).not.toBe(101);
        expect(await handshake()).not.toBe(101);
        expect(await handshake('http://localhost:3000')).not.toBe(101);

        process.env.NODE_ENV = 'development';
        expect(await handshake('http://localhost:3000')).toBe(101);
        process.env.NODE_ENV = 'production';
    });
});
