import type { AxiosAdapter, InternalAxiosRequestConfig } from 'axios';
import { createAuthenticatedApiClient } from '@brightpath/shared/api';
import { describe, expect, it, vi } from 'vitest';

const CSRF_VALUE = 'k'.repeat(43);

function cookieClient(options: {
  refresh?: () => Promise<boolean>;
  mayReplay?: (config: InternalAxiosRequestConfig) => boolean;
  respond: (config: InternalAxiosRequestConfig) => { status: number; data?: unknown };
}) {
  const seen: InternalAxiosRequestConfig[] = [];
  const adapter: AxiosAdapter = async (config) => {
    seen.push(config);
    const { status, data } = options.respond(config);
    const response = { data: data ?? {}, status, statusText: '', headers: {}, config };
    if (status >= 400) {
      const { AxiosError } = await import('axios');
      throw new AxiosError('failed', String(status), config, null, response);
    }
    return response;
  };
  const client = createAuthenticatedApiClient({
    baseURL: '/api/v1',
    timeout: 1000,
    cookieSession: {
      getCsrfToken: () => CSRF_VALUE,
      refreshSession: options.refresh ?? (async () => true),
      mayReplay: options.mayReplay,
    },
  });
  client.defaults.adapter = adapter;
  return { client, seen };
}

describe('US-51.2 portal cookie transport', () => {
  it('US-51.2 a safe read rides the cookie with no Authorization header and no CSRF value', async () => {
    const { client, seen } = cookieClient({ respond: () => ({ status: 200 }) });
    await client.get('/students', { headers: { Authorization: 'Bearer leftover' } });
    expect(seen[0].withCredentials).toBe(true);
    expect(seen[0].headers.Authorization).toBeUndefined();
    expect(seen[0].headers['x-bp-csrf']).toBeUndefined();
  });

  it('US-51.2 an unsafe write carries the session-bound x-bp-csrf value', async () => {
    const { client, seen } = cookieClient({ respond: () => ({ status: 200 }) });
    for (const method of ['post', 'put', 'patch', 'delete'] as const) {
      await client.request({ url: '/students', method });
    }
    expect(seen).toHaveLength(4);
    for (const config of seen) {
      expect(config.headers['x-bp-csrf']).toBe(CSRF_VALUE);
      expect(config.headers.Authorization).toBeUndefined();
      expect(config.withCredentials).toBe(true);
    }
  });

  it('FR-006 the cookie transport never produces a cookie-plus-Bearer request', async () => {
    const { client, seen } = cookieClient({ respond: () => ({ status: 200 }) });
    await client.post('/x', {}, { headers: { Authorization: 'Bearer injected' } });
    expect(seen[0].headers.Authorization).toBeUndefined();
  });

  it('FR-004 a 401 on a safe read rotates the session once and retries without a CSRF value', async () => {
    // Feature 56: an unsafe method whose outcome is ambiguous must not be
    // blindly replayed. CSRF rotation is asserted on the safe replay instead.
    const refresh = vi.fn(async () => true);
    let calls = 0;
    const { client, seen } = cookieClient({
      refresh,
      respond: () => (calls++ === 0 ? { status: 401 } : { status: 200 }),
    });
    const response = await client.get('/x');
    expect(response.status).toBe(200);
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(seen).toHaveLength(2);
    expect(seen[0].headers['x-bp-csrf']).toBeUndefined();
    expect(seen[1].headers['x-bp-csrf']).toBeUndefined();
    expect(seen[1].headers.Authorization).toBeUndefined();
  });

  it('FR-018 a refreshed request the hook refuses (sent as another principal) is not replayed: the original 401 stands', async () => {
    const refresh = vi.fn(async () => true);
    const mayReplay = vi.fn((_config: InternalAxiosRequestConfig) => false);
    const { client, seen } = cookieClient({ refresh, mayReplay, respond: () => ({ status: 401 }) });
    const failure = await client.get('/x').catch((error: unknown) => error);
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(mayReplay).toHaveBeenCalledTimes(1);
    expect(mayReplay.mock.calls[0][0]).toBe(seen[0]);
    expect(seen).toHaveLength(1);
    expect(failure).toMatchObject({ response: { status: 401 }, config: { _retry: true } });
  });

  it('FR-004 a refreshed request the hook allows is replayed once', async () => {
    let calls = 0;
    const { client, seen } = cookieClient({ mayReplay: () => true, respond: () => (calls++ === 0 ? { status: 401 } : { status: 200 }) });
    await expect(client.get('/x')).resolves.toMatchObject({ status: 200 });
    expect(seen).toHaveLength(2);
  });

  it('FR-004 an ended session (refresh false) surfaces the 401 instead of retrying', async () => {
    const { client, seen } = cookieClient({
      refresh: async () => false,
      respond: () => ({ status: 401 }),
    });
    await expect(client.get('/x')).rejects.toMatchObject({ response: { status: 401 } });
    expect(seen).toHaveLength(1);
  });
});
