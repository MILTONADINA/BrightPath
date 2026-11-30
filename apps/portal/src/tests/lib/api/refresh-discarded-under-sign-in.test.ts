import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { followUpStatus, sessionBodyOf } from '@/lib/web-session/bff-preprincipal-wire.fixture';
import { AxiosError, type InternalAxiosRequestConfig } from 'axios';

/**
 * Feature 42 FR-012/FR-018: a refresh on the wire when a sign-in STARTS (e.g. a reauth.ts step-up) has its answer
 * discarded by the client epoch. A discarded 200 has already rotated the cookie server-side, so it is no revocation:
 * the session stands once the sign-in failed, in either order. A sign-in that replaced the session, a deliberate
 * logout or a fence still win, and a revocation (refresh refused) is still fenced, purged and signed out at once.
 *
 * The real BffSessionClient, web-session projection, shared transport and terminal 401 handler are joined; only the
 * network, the local purge and the client-data flush are fakes (as in terminal-unauthorized-live-client.verify).
 */
const flushClientSessionData = vi.hoisted(() => vi.fn(async () => undefined));
vi.mock('@/contexts/auth-helpers', () => ({ flushClientSessionData }));
vi.mock('@/lib/config', () => ({ getConfig: () => ({ api: { timeout: 1000 } }) }));
vi.mock('@/lib/web-session/local-private-state', () => ({ purgeLocalPrivateState: async () => undefined }));

const holder = {
  userId: '20000000-0000-4000-8000-000000000021', tenantId: '30000000-0000-4000-8000-000000000001',
  role: 'teacher', mustChangePassword: false, assurance: 'aal1' as const, mfaRequired: false,
};
const signInProof = 'r'.repeat(43);
const rotatedProof = 's'.repeat(43);
const ok = (csrfToken = signInProof) => new Response(
  JSON.stringify({ success: true, data: sessionBodyOf(holder, csrfToken) }),
  { status: 200, headers: { 'Content-Type': 'application/json' } },
);
const refused = (status: number) => new Response(status === 204 ? null : JSON.stringify({ success: false }), { status });

type Answer = () => Response | Promise<Response>;
function wire() {
  const queues: Record<string, Answer[]> = { login: [], refresh: [], logout: [], status: [] };
  const sent: string[] = [];
  const fetch = vi.fn(async (url: string) => {
    const path = String(url).split('/').pop() ?? '';
    sent.push(path);
    const next = queues[path]?.shift();
    return next ? next() : refused(401);
  });
  return { queues, fetch, count: (path: string) => sent.filter((p) => p === path).length };
}
function held<T>() {
  let release: (value: T) => void = () => undefined;
  const promise = new Promise<T>((resolve) => { release = resolve; });
  return { promise, release };
}

let csrfSent: unknown[] = [];
async function load(statuses: Record<string, number[]>) {
  vi.resetModules();
  const { getBffSessionClient } = await import('@/lib/web-session/bff-session-client');
  const { getCsrfProof } = await import('@/lib/web-session/csrf-proof');
  const { backendApi } = await import('@/lib/api/backend-api-client');
  await import('@/lib/auth/terminal-unauthorized-handler');
  backendApi.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
    csrfSent.push(config.headers.get('x-bp-csrf'));
    const status = statuses[config.url ?? '']?.shift() ?? 200;
    const response = { status, statusText: 'fixture', headers: { 'content-type': 'application/json' },
      data: { success: true, data: {} }, config };
    if (status >= 400) throw new AxiosError('denied', 'ERR_BAD_RESPONSE', config, null, response);
    return response;
  };
  const client = getBffSessionClient();
  net.queues.login.push(() => ok());
  await client.login('t@school.test', 'pw');
  return { client, backendApi, getCsrfProof };
}

/** A read refused once (expired access) whose refresh is held on the wire; then a step-up sign-in starts. */
async function readThenStepUp(statuses: Record<string, number[]> = { '/students': [401] }) {
  const loaded = await load(statuses);
  const refresh = held<Response>();
  net.queues.refresh.push(() => refresh.promise);
  const read = loaded.backendApi.get('/students').catch((error: unknown) => error);
  await vi.waitFor(() => expect(net.count('refresh')).toBe(1));
  const login = held<Response>();
  net.queues.login.push(() => login.promise);
  const stepUp = loaded.client.login('t@school.test', 'step-up');
  await vi.waitFor(() => expect(net.count('login')).toBe(2));
  return { ...loaded, read, refresh, login, stepUp };
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));
const originalLocation = window.location;
let assign: ReturnType<typeof vi.fn>;
let net: ReturnType<typeof wire>;

beforeEach(() => {
  sessionStorage.clear();
  localStorage.clear();
  flushClientSessionData.mockClear();
  csrfSent = [];
  assign = vi.fn();
  Object.defineProperty(window, 'location', { configurable: true, value: { pathname: '/dashboard', assign } });
  net = wire();
  // ADR-007 §7: the status read after a sign-in or refresh answer repeats that session.
  vi.stubGlobal('fetch', followUpStatus(net.fetch));
});
afterEach(() => {
  Object.defineProperty(window, 'location', { configurable: true, value: originalLocation });
  vi.unstubAllGlobals();
});

describe('a successful refresh discarded because a sign-in started', () => {
  it('the sign-in fails AFTER the refresh answered: the rotated session stands, with its new proof', async () => {
    const { client, backendApi, read, refresh, login, stepUp } = await readThenStepUp();
    refresh.release(ok(rotatedProof)); // the refresh answers while the step-up is still on the wire
    await settle();
    expect(client.getState()).toMatchObject({ kind: 'authenticated' });
    login.release(refused(401));
    await expect(stepUp).resolves.toMatchObject({ ok: false, reason: 'invalid' });
    await expect(read).resolves.toMatchObject({ status: 200 }); // replayed on the rotated cookie
    await settle();
    expect(net.count('logout')).toBe(0);
    expect(assign).not.toHaveBeenCalled();
    expect(flushClientSessionData).not.toHaveBeenCalled();
    expect(client.getState()).toMatchObject({ kind: 'authenticated', principal: { userId: holder.userId } });
    await expect(backendApi.post('/notes', {})).resolves.toMatchObject({ status: 200 });
    expect(csrfSent[csrfSent.length - 1]).toBe(rotatedProof);
  });

  it('the sign-in REPLACES the session meanwhile: the stale rotation is dropped, the new session kept, nothing signed out', async () => {
    const { client, getCsrfProof, read, refresh, login, stepUp } = await readThenStepUp();
    // The sign-in's cookie landed last, so the server's status answer is the replacement's (ok() = its proof).
    net.queues.status.push(() => ok());
    refresh.release(ok(rotatedProof));
    await settle();
    login.release(ok());
    await expect(stepUp).resolves.toMatchObject({ ok: true });
    await read;
    await settle();
    expect(net.count('status')).toBe(1); // whom the cookie holds was asked, not assumed
    expect(net.count('logout')).toBe(0);
    expect(assign).not.toHaveBeenCalled();
    expect(client.getState()).toMatchObject({ kind: 'authenticated', principal: { userId: holder.userId } });
    expect(getCsrfProof()).toBe(signInProof); // the replacement's proof, not the replaced session's rotation
  });

  it('a deliberate logout during the discarded refresh is not undone: the session never comes back', async () => {
    const { client, getCsrfProof, read, refresh, login, stepUp } = await readThenStepUp();
    net.queues.logout.push(() => refused(204));
    const kinds: string[] = [];
    client.subscribe(() => kinds.push(client.getState().kind));
    const out = client.logout();
    login.release(refused(401));
    await expect(stepUp).resolves.toMatchObject({ ok: false, reason: 'invalid' });
    refresh.release(ok(rotatedProof));
    await expect(out).resolves.toBe('revoked');
    await read;
    await settle();
    expect(kinds).not.toContain('authenticated');
    expect(client.getState().kind).toBe('anonymous');
    expect(getCsrfProof()).toBeNull();
    expect(net.count('logout')).toBe(1);
  });

  it('a fence during the discarded refresh is not undone: the locked session stays locked', async () => {
    const { client, getCsrfProof, read, refresh, login, stepUp } = await readThenStepUp();
    await client.fenceFromDenial();
    expect(client.getState().kind).toBe('reauth_required');
    login.release(refused(401));
    await stepUp;
    refresh.release(ok(rotatedProof));
    await read;
    await settle();
    expect(client.getState().kind).not.toBe('authenticated');
    expect(getCsrfProof()).not.toBe(rotatedProof);
  });
});

describe('a REVOKED session whose refresh is discarded because a sign-in started is still purged (FR-018)', () => {
  it.each([
    ['fails before the refused refresh answers', true],
    ['fails after the refused refresh answered', false],
  ])('the sign-in %s: purged, signed out, /auth', async (_order, signInFirst) => {
    const { client, read, refresh, login, stepUp } = await readThenStepUp();
    if (signInFirst) {
      login.release(refused(401));
      await stepUp;
      refresh.release(refused(401));
    } else {
      refresh.release(refused(401));
      await settle();
      login.release(refused(401));
      await stepUp;
    }
    await read;
    await vi.waitFor(() => expect(assign).toHaveBeenCalledWith('/auth'));
    expect(flushClientSessionData).toHaveBeenCalledTimes(1);
    expect(client.getState().kind).not.toBe('authenticated');
  });
});
