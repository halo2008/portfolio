import { ChatGateway } from './chat.gateway';

describe('ChatGateway limits', () => {
  const originalEnv = process.env;
  const execute = jest.fn();
  const fetchMock = jest.fn();
  let gateway: ChatGateway;

  const clientFrom = (forwardedFor: string) => ({
    id: 'socket-1',
    emit: jest.fn(),
    disconnect: jest.fn(),
    handshake: { headers: { 'x-forwarded-for': forwardedFor }, address: '10.0.0.1' },
  }) as any;

  beforeEach(() => {
    jest.useFakeTimers();
    process.env = { ...originalEnv, NODE_ENV: 'production', RECAPTCHA_SECRET_KEY: 'se&cret' };
    fetchMock.mockReset().mockResolvedValue({ json: async () => ({ success: true, score: 0.9 }) });
    global.fetch = fetchMock;
    execute.mockReset().mockResolvedValue({ response: 'ok', timings: { searchMs: 1, llmMs: 1 } });
    gateway = new ChatGateway(
      { execute } as any,
      { isHumanMode: async () => false, getThreadBySocketId: async () => 'thread', saveMessage: jest.fn() } as any,
      { logUserMessage: jest.fn(), logAiResponse: jest.fn() } as any,
      { observeVectorSearchLatency: jest.fn(), observeLlmLatency: jest.fn(), incrementLlmRequests: jest.fn() } as any,
    );
  });

  afterEach(() => {
    jest.useRealTimers();
    process.env = originalEnv;
  });

  const valid = { text: 'Hello', sessionId: 'main_page_0b1f7c1e-5a55-4c8e-9d0a-1f2e3d4c5b6a', captcha: 'a&secret=b', language: 'pl' };

  it('answers the payload the site sends and posts the captcha as an encoded form', async () => {
    await gateway.handleMessage(valid, clientFrom('198.51.100.7'));

    expect(execute).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://www.google.com/recaptcha/api/siteverify');
    expect(init.body.toString()).toBe('secret=se%26cret&response=a%26secret%3Db');
  });

  it.each([
    undefined,
    null,
    'text',
    { ...valid, text: { length: 1 } },
    { ...valid, text: '  ' },
    { ...valid, text: 'x'.repeat(5001) },
    { ...valid, sessionId: 'a/b/c' },
    { ...valid, captcha: {} },
    { ...valid, language: 'de' },
  ])('rejects malformed payload %#', async (payload) => {
    const client = clientFrom('198.51.100.7');
    await gateway.handleMessage(payload, client);

    expect(client.emit).toHaveBeenCalledWith('messageToClient', expect.objectContaining({ sender: 'System' }));
    expect(fetchMock).not.toHaveBeenCalled();
    expect(execute).not.toHaveBeenCalled();
  });

  it('limits messages per real address across connections and forged headers', async () => {
    for (let i = 0; i < 12; i++) await gateway.handleMessage(valid, clientFrom(`203.0.113.${i}, 198.51.100.7`));
    expect(execute).toHaveBeenCalledTimes(10);

    await gateway.handleMessage(valid, clientFrom('198.51.100.8'));
    expect(execute).toHaveBeenCalledTimes(11);
  });

  it('expires each address on its own and forgets idle ones', async () => {
    const send = async (ip: string, times: number) => {
      for (let i = 0; i < times; i++) await gateway.handleMessage(valid, clientFrom(ip));
    };
    await send('198.51.100.7', 11);
    jest.advanceTimersByTime(50_000);
    await send('198.51.100.8', 10);
    jest.advanceTimersByTime(11_000);
    await send('198.51.100.7', 1);
    expect(execute).toHaveBeenCalledTimes(21);

    jest.advanceTimersByTime(59_000);
    await send('198.51.100.8', 1);
    expect(execute).toHaveBeenCalledTimes(22);

    jest.advanceTimersByTime(60_000);
    await send('198.51.100.9', 1);
    expect((gateway as any).rateWindows.size).toBe(1);
  });
});
