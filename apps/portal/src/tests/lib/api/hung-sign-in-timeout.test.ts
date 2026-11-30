import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { followUpStatus, sessionBodyOf } from '@/lib/web-session/bff-preprincipal-wire.fixture';
import { AxiosError, type InternalAxiosRequestConfig } from 'axios';

/**
 * Feature 42 FR-018 + FR-012: the terminal 401 handler and its cleanup wait for a sign-in in flight
 * (`webSessionSignInSettled`). Every BFF session request is now bounded by `getConfig().api.timeout`
 * (lib/web-session/bounded-fetch.ts), so a hung sign-in ends `offline` and cannot hold a revocation open.
 * Real BffSessionClient, web-session projection, shared transport and terminal handler; the network, the local purge
 * and the client-data flush are fakes.
 */
const TIMEOUT_MS = vi.hoisted(() => 600);
const flushClientSessionData = vi.hoisted(() => vi.fn(async () => undefined));
vi.mock('@/contexts/auth-helpers', () => ({ flushClientSessionData }));
vi.mock('@/lib/config', () => ({ getConfig: () => ({ api: { timeout: TIMEOUT_MS } }) }));
vi.mock('@/lib/web-session/local-private-state', () => ({ purgeLocalPrivateState: async () => undefined }));

const holder = {
  userId: '20000000-0000-4000-8000-000000000021', tenantId: '30000000-0000-4000-8000-000000000001',
  role: 'teacher', mustChangePassword: false, assurance: 'aal1' as const, mfaRequired: false,
};
const ok = () => new Response(
  JSON.stringify({ success: true, data: sessionBodyOf(holder, 'r'.repeat(43)) }),
  { status: 200, headers: { 'Content-Type': 'application/json' } },
);
const refused = (status: number) => new Response(status === 204 ? null : JSON.stringify({ success: false }), { status });
const never = () => new Promise<Response>(() => undefined);

type Answer = () => Response | Promise<Response>;
const queues: Record<string, Answer[]> = {};
const signals: Array<AbortSignal | null | undefined> = [];
const sent: string[] = [];
const count = (path: string) => sent.filter((p) => p === path).length;
const fetch = vi.fn(async (url: string, init?: RequestInit) => {
  const path = String(url).split('/').pop() ?? '';
  sent.push(path);
  signals.push(init?.signal);
  const next = queues[path]?.shift();
  return next ? next() : refused(401);
});

const originalLocation = window.location;
let assign: ReturnType<typeof vi.fn>;

beforeEach(() => {
  for (const path of ['login', 'refresh', 'logout', 'status']) queues[path] = [];
  signals.length = 0;
  sent.length = 0;
  sessionStorage.clear();
  flushClientSessionData.mockClear();
  assign = vi.fn();
  Object.defineProperty(window, 'location', { configurable: true, value: { pathname: '/dashboard', assign } });
  // ADR-007 §7: the status read after a sign-in or refresh answer repeats that session.
  vi.stubGlobal('fetch', followUpStatus(fetch));
});
afterEach(() => {
  Object.defineProperty(window, 'location', { configurable: true, value: originalLocation });
  vi.unstubAllGlobals();
});

async function load() {
  vi.resetModules();
  const webSession = await import('@/lib/api/auth/web-session');
  const { getBffSessionClient } = await import('@/lib/web-session/bff-session-client');
  const { backendApi } = await import('@/lib/api/backend-api-client');
  await import('@/lib/auth/terminal-unauthorized-handler');
  return { webSession, client: getBffSessionClient(), backendApi };
}

describe('a hung sign-in is bounded by the API timeout', () => {
  it('a revocation arriving during a hung sign-in is purged, signed out and leaves for /auth once the timeout fires', async () => {
    const { client, backendApi } = await load();
    queues.login.push(() => ok());
    await client.login('t@school.test', 'pw');
    queues.login.push(never); // the step-up sign-in never answers
    backendApi.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      // The session was revoked server-side: every read is refused, and its refresh too (empty queue: 401).
      const response = { status: 401, statusText: 'fixture', headers: {}, data: { success: false }, config };
      throw new AxiosError('denied', 'ERR_BAD_RESPONSE', config, null, response);
    };
    let settled = false;
    const stepUp = client.login('t@school.test', 'step-up').finally(() => { settled = true; });
    await vi.waitFor(() => expect(count('login')).toBe(2));
    const read = backendApi.get('/students').catch((error: unknown) => error);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(settled).toBe(false); // still inside the bound
    expect(count('refresh')).toBe(0); // shared with the sign-in on the wire, which holds the revocation open...
    expect(assign).not.toHaveBeenCalled();
    await expect(stepUp).resolves.toEqual({ ok: false, reason: 'offline' }); // ...until the timeout ends it
    expect(assign).not.toHaveBeenCalled(); // nothing was purged before the timeout fired
    expect(signals[1]?.aborted).toBe(true); // the hung request itself was aborted
    await read;
    await vi.waitFor(() => expect(assign).toHaveBeenCalledWith('/auth'));
    expect(count('refresh')).toBe(1);
    expect(flushClientSessionData).toHaveBeenCalledTimes(1);
    expect(client.getState().kind).not.toBe('authenticated');
  });

  it('a timed-out sign-in is the generic unavailable failure to the web-session API, never a denial', async () => {
    const { webSession } = await load();
    queues.login.push(never);
    await expect(webSession.webSessionLogin('t@school.test', 'pw')).rejects.toMatchObject({ failure: 'unavailable' });
  });

  it('an answer inside the bound is unaffected and its signal is not aborted later', async () => {
    const { client } = await load();
    queues.login.push(() => ok());
    await expect(client.login('t@school.test', 'pw')).resolves.toMatchObject({ ok: true });
    await new Promise((resolve) => setTimeout(resolve, TIMEOUT_MS * 2));
    expect(signals[0]?.aborted).toBe(false);
    expect(client.getState().kind).toBe('authenticated');
  });
});
