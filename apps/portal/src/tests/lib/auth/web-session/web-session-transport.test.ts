/**
 * INV-SEC-028 / ADR-005 AUTH-WEB-AC-001/004: the shared same-origin cookie
 * transport (@brightpath/shared/api). Requests are answered by an axios
 * adapter, so this proves the client contract, not a browser or the backend.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import {
  AxiosError,
  type AxiosAdapter,
  type AxiosResponse,
  type InternalAxiosRequestConfig,
} from 'axios';
import {
  assertSameOriginApiBase,
  createWebSessionApiClient,
  isPreSessionApiPath,
  type WebSessionApiClientOptions,
} from '@brightpath/shared/api';

const CSRF_A = 'A'.repeat(43);
const CSRF_B = 'B'.repeat(43);

type Reply = { status: number; data?: unknown };
interface Seen {
  method: string;
  url: string;
  headers: Record<string, unknown>;
}

function harness(
  replies: Array<Reply | ((config: InternalAxiosRequestConfig) => Reply)>,
  overrides: Partial<WebSessionApiClientOptions> = {},
) {
  const seen: Seen[] = [];
  let csrf = CSRF_A;
  const options: WebSessionApiClientOptions = {
    baseURL: '/api/v1',
    timeout: 1_000,
    getCsrfToken: vi.fn(async () => csrf),
    reloadCsrfToken: vi.fn(async () => {
      csrf = CSRF_B;
      return csrf;
    }),
    refreshSession: vi.fn(async () => true),
    events: {
      unauthorized: vi.fn(),
      mfaRequired: vi.fn(),
      serverError: vi.fn(),
      networkError: vi.fn(),
      coldStartRetry: vi.fn(),
      refreshError: vi.fn(),
    },
    sleep: async () => undefined,
    ...overrides,
  };
  const client = createWebSessionApiClient(options);
  const adapter: AxiosAdapter = async (config) => {
    const headers = Object.fromEntries(
      Object.entries(config.headers?.toJSON?.() ?? config.headers ?? {}),
    );
    seen.push({
      method: String(config.method).toUpperCase(),
      url: `${config.baseURL ?? ''}${config.url ?? ''}`,
      headers,
    });
    const next = replies.shift();
    if (!next) throw new Error('unexpected request');
    const reply = typeof next === 'function' ? next(config) : next;
    const response: AxiosResponse = {
      data: reply.data ?? null,
      status: reply.status,
      statusText: String(reply.status),
      headers: {},
      config,
      request: {},
    };
    if (reply.status >= 200 && reply.status < 300) return response;
    throw new AxiosError(
      `Request failed with status code ${reply.status}`,
      AxiosError.ERR_BAD_REQUEST,
      config,
      {},
      response,
    );
  };
  client.defaults.adapter = adapter;
  return { client, seen, options };
}

const authorizationOf = (seen: Seen) =>
  Object.entries(seen.headers).find(([name]) => name.toLowerCase() === 'authorization');

describe('web-session cookie transport (INV-SEC-028)', () => {
  it('requires a same-origin API path so the host-only cookie never travels elsewhere', () => {
    expect(assertSameOriginApiBase('/api/v1')).toBe('/api/v1');
    for (const base of [
      'https://brightpath-backend-delta.vercel.app/api/v1',
      '//evil.example/api',
      'api/v1',
      '/api/v1?x=1',
      '/api/v1#x',
      '/\\evil.example',
    ]) {
      expect(() => assertSameOriginApiBase(base)).toThrow(
        'Web session transport requires a same-origin API path',
      );
      expect(() => harness([], { baseURL: base })).toThrow();
    }
  });

  it('never sends an Authorization header, even when a caller supplies one', async () => {
    const { client, seen } = harness([{ status: 200, data: {} }, { status: 201, data: {} }]);
    await client.get('/students', { headers: { Authorization: 'Bearer canary' } });
    await client.post('/students', {}, { headers: { authorization: 'Bearer canary' } });
    expect(seen).toHaveLength(2);
    for (const request of seen) expect(authorizationOf(request)).toBeUndefined();
    expect(JSON.stringify(seen)).not.toContain('canary');
  });

  it('attaches the session-bound CSRF value to every unsafe method and never to safe ones', async () => {
    const { client, seen, options } = harness(
      Array.from({ length: 6 }, () => ({ status: 200, data: {} })),
    );
    await client.get('/a');
    await client.head('/a');
    expect(options.getCsrfToken).not.toHaveBeenCalled();
    await client.post('/a', {});
    await client.put('/a', {});
    await client.patch('/a', {});
    await client.delete('/a');
    expect(seen.map((s) => [s.method, s.headers['X-BP-CSRF']])).toEqual([
      ['GET', undefined],
      ['HEAD', undefined],
      ['POST', CSRF_A],
      ['PUT', CSRF_A],
      ['PATCH', CSRF_A],
      ['DELETE', CSRF_A],
    ]);
    expect(seen.every((s) => s.url.startsWith('/api/v1/'))).toBe(true);
  });

  it('unwraps the backend envelope', async () => {
    const { client } = harness([
      { status: 200, data: { success: true, data: { id: 1 }, meta: { timestamp: 't' } } },
    ]);
    const res = await client.get('/a');
    expect(res.data).toEqual({ id: 1 });
  });

  it('refreshes once on a 401 and retries the request once, then treats a second 401 as terminal', async () => {
    const { client, options } = harness([
      { status: 401 },
      { status: 200, data: { ok: true } },
      { status: 401 },
      { status: 401 },
    ]);
    await expect(client.get('/a')).resolves.toMatchObject({ data: { ok: true } });
    expect(options.refreshSession).toHaveBeenCalledTimes(1);
    const terminal = await client.get('/b').catch((error: AxiosError) => error);
    expect((terminal as AxiosError).response?.status).toBe(401);
    expect((terminal as AxiosError).config?._retry).toBe(true);
    expect(options.refreshSession).toHaveBeenCalledTimes(2);
  });

  it('propagates a 401 marked retried when no session can be refreshed', async () => {
    const { client, options } = harness([{ status: 401 }], {
      refreshSession: vi.fn(async () => false),
    });
    const error = (await client.get('/a').catch((e: AxiosError) => e)) as AxiosError;
    expect(error.response?.status).toBe(401);
    expect(error.config?._retry).toBe(true);
    expect(options.events?.unauthorized).toHaveBeenCalledTimes(1);
  });

  it.each([
    '/auth/web-session/login',
    '/auth/web-session/recovery/request',
    '/auth/web-session/recovery/complete',
    '/auth/web-session/setup/complete',
    '/auth/web-session/invitation/preview',
    '/auth/web-session/invitation/accept',
  ])('does not read a 401 from pre-session %s as an expired session', async (path) => {
    const { client, options } = harness([{ status: 401 }]);
    const error = (await client.post(path, {}).catch((e: AxiosError) => e)) as AxiosError;
    expect(error.response?.status).toBe(401);
    expect(options.refreshSession).not.toHaveBeenCalled();
    expect(options.events?.unauthorized).not.toHaveBeenCalled();
  });

  it('treats every operation that publishes x-bff-auth-refusal-statuses as pre-session (derived from openapi.json)', async () => {
    type Op = { security?: unknown[]; responses?: Record<string, unknown> };
    const spec = JSON.parse(
      readFileSync(
        resolve(process.cwd(), '../../backend/openapi.json'),
        'utf8',
      ),
    ) as { paths: Record<string, Record<string, Op & Record<string, unknown>>> };
    const preSession: string[] = [];
    const sessionBound: string[] = [];
    for (const [path, item] of Object.entries(spec.paths)) {
      if (!path.startsWith('/api/v1/auth/web-session/')) continue;
      for (const op of Object.values(item)) {
        if (op['x-bff-auth-refusal-statuses']) preSession.push(path.replace('/api/v1', ''));
        else if (op.security?.length && op.responses?.['401']) sessionBound.push(path.replace('/api/v1', ''));
      }
    }
    expect(preSession.length).toBeGreaterThan(0);
    expect(sessionBound.length).toBeGreaterThan(0);
    for (const path of preSession) {
      const { client, options } = harness([{ status: 401 }]);
      const error = (await client.post(path, {}).catch((e: AxiosError) => e)) as AxiosError;
      expect(error.response?.status, path).toBe(401);
      expect(options.refreshSession, path).not.toHaveBeenCalled();
    }
    for (const path of sessionBound) {
      const { client, options } = harness([{ status: 401 }, { status: 200, data: {} }]);
      await client.post(path, {}).catch(() => undefined);
      expect(options.refreshSession, path).toHaveBeenCalledTimes(1);
    }
  });

  it('matches the pre-session path list to openapi.json exactly, in both directions', () => {
    const spec = JSON.parse(
      readFileSync(resolve(process.cwd(), '../../backend/openapi.json'), 'utf8'),
    ) as { paths: Record<string, Record<string, Record<string, unknown>>> };
    const declared = new Set<string>();
    const all = new Set<string>();
    for (const [path, item] of Object.entries(spec.paths)) {
      if (!path.startsWith('/api/v1/auth/web-session/')) continue;
      const relative = path.replace('/api/v1', '');
      all.add(relative);
      if (Object.values(item).some((op) => op['x-bff-auth-refusal-statuses'])) {
        declared.add(relative);
      }
    }
    expect(declared.size).toBeGreaterThan(0);
    // Too broad: a session-bound route the matcher treats as pre-session.
    // Too narrow: a declared pre-session route the matcher misses.
    expect([...all].filter(isPreSessionApiPath).sort()).toEqual([...declared].sort());
    // The matcher must not widen past the exact documented paths.
    for (const path of declared) {
      expect(isPreSessionApiPath(`${path}/extra`), path).toBe(false);
      expect(isPreSessionApiPath(`${path}x`), path).toBe(false);
    }
  });

  it('still refreshes on a 401 from a session-bound ceremony route', async () => {
    const { client, options } = harness([{ status: 401 }, { status: 200, data: {} }]);
    await client.post('/auth/web-session/password/change', {});
    expect(options.refreshSession).toHaveBeenCalledTimes(1);
  });

  it('re-probes the CSRF value once after a stale-value refusal and retries with the new one', async () => {
    const refusal = { status: 403, data: { message: 'Web session request refused' } };
    const { client, seen, options } = harness([refusal, { status: 201, data: {} }, refusal, refusal]);
    await client.post('/a', {});
    expect(options.reloadCsrfToken).toHaveBeenCalledTimes(1);
    expect(seen.map((s) => s.headers['X-BP-CSRF'])).toEqual([CSRF_A, CSRF_B]);
    const second = (await client.post('/b', {}).catch((e: AxiosError) => e)) as AxiosError;
    expect(second.response?.status).toBe(403);
    expect(options.reloadCsrfToken).toHaveBeenCalledTimes(2);
    expect(seen).toHaveLength(4);
  });

  it('never re-probes for MFA or other 403s and never re-probes safe methods', async () => {
    const { client, options } = harness([
      { status: 403, data: { error: { code: 'MFA_REQUIRED' } } },
      { status: 403, data: { message: 'Forbidden resource' } },
      { status: 403, data: { message: 'Web session request refused' } },
    ]);
    await expect(client.post('/a', {})).rejects.toBeInstanceOf(AxiosError);
    expect(options.events?.mfaRequired).toHaveBeenCalledTimes(1);
    await expect(client.post('/a', {})).rejects.toBeInstanceOf(AxiosError);
    await expect(client.get('/a')).rejects.toBeInstanceOf(AxiosError);
    expect(options.reloadCsrfToken).not.toHaveBeenCalled();
  });
});
