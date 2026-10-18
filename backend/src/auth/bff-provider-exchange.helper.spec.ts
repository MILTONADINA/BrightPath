import { createServer, type Server } from 'node:http';
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import { BffProviderExchange } from './bff-provider-exchange.helper';

const origin = 'https://provider.example.test';
const key = 'isolated-provider-api-key';
const pair = {
  token_type: 'bearer',
  access_token: 'access-canary',
  refresh_token: 'refresh-canary',
  user: { id: 'untrusted-user' },
};

describe('BFF provider exchange through a disposable local HTTP transport fixture', () => {
  let server: Server;
  let base: string;
  let mode: string;
  let responseBody: unknown;
  const seen: Array<{
    url: string;
    headers: Record<string, unknown>;
    body: unknown;
  }> = [];
  const transport = jest.fn<typeof fetch>();
  let exchange: BffProviderExchange;

  beforeAll(async () => {
    server = createServer(async (req, res) => {
      const chunks: Buffer[] = [];
      for await (const chunk of req) chunks.push(Buffer.from(chunk));
      seen.push({
        url: req.url!,
        headers: req.headers,
        body: JSON.parse(Buffer.concat(chunks).toString()),
      });
      res.setHeader('Content-Type', 'application/json');
      if (mode === 'stall-headers') return;
      if (mode === 'stall-body') {
        res.writeHead(200);
        res.write('{');
        return;
      }
      if (mode === 'disconnect') {
        req.socket.destroy();
        return;
      }
      if (mode === 'redirect') {
        res.writeHead(307, { Location: `${base}/unexpected` });
        res.end('secret redirect');
        return;
      }
      if (mode === 'oversized') {
        res.writeHead(200);
        res.write('x'.repeat(262144));
        res.end('x');
        return;
      }
      if (mode === 'bad-utf8') {
        res.end(Buffer.from([0xff, 0xfe]));
        return;
      }
      if (mode === 'invalid-json') {
        res.end('secret-invalid-json');
        return;
      }
      if (/^status-/.test(mode)) {
        res.statusCode = Number(mode.slice(7));
        res.end('private-provider-error');
        return;
      }
      res.end(JSON.stringify(responseBody));
    });
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });
  beforeEach(() => {
    mode = 'success';
    responseBody = pair;
    seen.length = 0;
    transport.mockReset();
    // Test-only transport mapping; production configuration still requires HTTPS.
    // Actual fetch controls streaming, abort and redirect behavior on local I/O.
    transport.mockImplementation((input, init) => {
      const url = new URL(String(input));
      if (url.origin !== origin) throw new Error('Unexpected provider');
      return fetch(`${base}${url.pathname}${url.search}`, init);
    });
    exchange = new BffProviderExchange(origin, key, 1000, transport);
  });
  afterEach(() => {
    server.closeAllConnections();
  });
  afterAll(async () => {
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  it('sends the exact password grant without credential mutation and retains only the pair', async () => {
    expect(
      await exchange.password('Person@example.test', ' raw Pässword '),
    ).toEqual({
      accessToken: pair.access_token,
      refreshToken: pair.refresh_token,
    });
    expect(seen).toHaveLength(1);
    expect(seen[0].url).toBe('/auth/v1/token?grant_type=password');
    expect(seen[0].body).toEqual({
      email: 'Person@example.test',
      password: ' raw Pässword ',
    });
    expect(seen[0].headers.apikey).toBe(key);
    expect(seen[0].headers.authorization).toBeUndefined();
    expect(seen[0].headers.cookie).toBeUndefined();
    expect(transport.mock.calls[0][1]).toMatchObject({
      redirect: 'error',
      credentials: 'omit',
      cache: 'no-store',
      method: 'POST',
    });
    expect(JSON.stringify(exchange)).not.toContain(key);
  });

  it('sends exactly one refresh grant with no stale access token', async () => {
    await exchange.refresh('private-old-refresh');
    expect(seen[0].url).toBe('/auth/v1/token?grant_type=refresh_token');
    expect(seen[0].body).toEqual({ refresh_token: 'private-old-refresh' });
    expect(transport).toHaveBeenCalledTimes(1);
  });

  it.each([400, 401, 403])(
    'redacts credential denial %s without retry',
    async (status) => {
      mode = `status-${status}`;
      await expect(
        exchange.password('user@example.test', 'secret'),
      ).rejects.toMatchObject({
        status: 401,
        message: 'Authentication failed',
      });
      expect(transport).toHaveBeenCalledTimes(1);
    },
  );

  it.each([
    'status-429',
    'status-500',
    'status-503',
    'status-204',
    'redirect',
    'disconnect',
    'oversized',
    'bad-utf8',
    'invalid-json',
  ])('fails closed without leaking or repeating after %s', async (failure) => {
    mode = failure;
    await expect(exchange.refresh('private-old-refresh')).rejects.toMatchObject(
      { status: 503, message: 'Identity provider is unavailable' },
    );
    expect(transport).toHaveBeenCalledTimes(1);
    expect(seen).toHaveLength(1);
  });

  it.each(['stall-headers', 'stall-body'])(
    'bounds %s using actual fetch abort and never retries',
    async (failure) => {
      mode = failure;
      exchange = new BffProviderExchange(origin, key, 500, transport);
      const start = Date.now();
      await expect(
        exchange.refresh('private-old-refresh'),
      ).rejects.toMatchObject({ status: 503 });
      expect(Date.now() - start).toBeLessThan(3000);
      expect(transport).toHaveBeenCalledTimes(1);
      expect(seen).toHaveLength(1);
    },
  );

  it.each(
    [
      null,
      [],
      {},
      { ...pair, token_type: 'Basic' },
      { ...pair, access_token: '' },
      { ...pair, refresh_token: 1 },
      { ...pair, refresh_token: 'x'.repeat(16385) },
      { ...pair, access_token: '\ud800' },
    ].map((value) => ({ value })),
  )('rejects malformed successful provider data %#', async ({ value }) => {
    responseBody = value;
    await expect(exchange.refresh('private-old-refresh')).rejects.toMatchObject(
      { status: 503 },
    );
    expect(transport).toHaveBeenCalledTimes(1);
  });

  it('does not propagate even an exception thrown by the injected transport', async () => {
    transport.mockRejectedValue(new Error('private-refresh-secret'));
    await expect(
      exchange.refresh('private-refresh-secret'),
    ).rejects.toMatchObject({ message: 'Identity provider is unavailable' });
    expect(transport).toHaveBeenCalledTimes(1);
  });

  it('rejects oversized advertised body and cancels transport', async () => {
    let signal: AbortSignal | null | undefined;
    transport.mockImplementation(async (_url, init) => {
      signal = init?.signal;
      return new Response('secret', {
        status: 200,
        headers: { 'Content-Length': '262145' },
      });
    });
    await expect(exchange.refresh('old-refresh')).rejects.toMatchObject({
      status: 503,
    });
    expect(signal?.aborted).toBe(true);
  });

  it.each(['', 'x'.repeat(16385), '\ud800'])(
    'rejects malformed input before network %#',
    async (value) => {
      await expect(exchange.refresh(value)).rejects.toMatchObject({
        status: 401,
      });
      await expect(
        exchange.password('user@example.test', value),
      ).rejects.toMatchObject({ status: 401 });
      expect(transport).not.toHaveBeenCalled();
    },
  );

  it.each([
    'http://provider.example',
    `${origin}/`,
    `${origin}?x=1`,
    'https://user:secret@provider.example',
    'https://*.example',
    'not-url',
  ])('rejects noncanonical provider configuration %#', (value) => {
    expect(() => new BffProviderExchange(value, key, 100, transport)).toThrow(
      'Invalid BFF provider configuration',
    );
  });

  it.each([0, -1, 0.5, NaN, Infinity, 30001])(
    'requires an explicit bounded timeout %s',
    (value) => {
      expect(
        () => new BffProviderExchange(origin, key, value, transport),
      ).toThrow();
    },
  );

  it.each(['', 'secret\r\nHeader: injected', 'a b', 'x'.repeat(16385)])(
    'rejects an invalid API key without revealing it %#',
    (value) => {
      expect(
        () => new BffProviderExchange(origin, value, 100, transport),
      ).toThrow('Invalid BFF provider configuration');
    },
  );
});

describe('INV-SEC-030 throwaway provider session sign-out', () => {
  const transport = jest.fn<typeof fetch>();
  const exchange = new BffProviderExchange(origin, key, 1000, transport);
  beforeEach(() => transport.mockReset());

  it('ends exactly the presented session locally, without redirects, cookies or SDK state', async () => {
    transport.mockResolvedValue(new Response(null, { status: 204 }));
    await expect(exchange.signOut('throwaway-access')).resolves.toBeUndefined();
    expect(transport).toHaveBeenCalledTimes(1);
    const [url, init] = transport.mock.calls[0];
    expect(String(url)).toBe(`${origin}/auth/v1/logout?scope=local`);
    expect(init).toMatchObject({
      method: 'POST',
      redirect: 'error',
      credentials: 'omit',
      cache: 'no-store',
      headers: {
        apikey: key,
        Authorization: 'Bearer throwaway-access',
        Accept: 'application/json',
      },
    });
  });

  it('never throws and never reaches the network for an unusable token', async () => {
    for (const bad of ['', 'x'.repeat(16385), '\ud800'])
      await expect(exchange.signOut(bad)).resolves.toBeUndefined();
    expect(transport).not.toHaveBeenCalled();
  });

  it.each([
    [
      'a provider error status',
      () => new Response('private-provider-error', { status: 500 }),
    ],
    ['a transport failure', () => Promise.reject(new Error('socket hang up'))],
  ])(
    'swallows %s without surfacing any provider text',
    async (_name, answer) => {
      transport.mockImplementation(() => Promise.resolve().then(answer));
      await expect(
        exchange.signOut('throwaway-access'),
      ).resolves.toBeUndefined();
    },
  );

  it('aborts a stalled call within the bounded timeout', async () => {
    const quick = new BffProviderExchange(origin, key, 20, transport);
    let signal: AbortSignal | null | undefined;
    transport.mockImplementation(
      (_url, init) =>
        new Promise((_resolve, reject) => {
          signal = init?.signal;
          init?.signal?.addEventListener('abort', () =>
            reject(new Error('aborted')),
          );
        }),
    );
    await expect(quick.signOut('throwaway-access')).resolves.toBeUndefined();
    expect(signal?.aborted).toBe(true);
  });
});
