import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { followUpStatus, sessionBodyOf } from '@/lib/web-session/bff-preprincipal-wire.fixture';
import { AxiosError, type InternalAxiosRequestConfig } from 'axios';

/**
 * Independent verification (b16, second round) of 6442d13362 / 1e5ec979f4 against the REAL pieces joined together:
 * BffSessionClient (with SignInFlight), the web-session projection, the shared transport's 401 refresh branch and the
 * terminal 401 handler. Only the network, the local purge and the client-data flush are fakes.
 *
 * Titles starting "BROKEN (characterization)" pin what the code does today where the verifier judges it wrong; the
 * verification report names each one. A fix must flip that expectation, never delete it.
 */
const flushClientSessionData = vi.hoisted(() => vi.fn(async () => undefined));
vi.mock('@/contexts/auth-helpers', () => ({ flushClientSessionData }));
vi.mock('@/lib/config', () => ({ getConfig: () => ({ api: { timeout: 1000 } }) }));
vi.mock('@/lib/web-session/local-private-state', () => ({ purgeLocalPrivateState: async () => undefined }));

const holder = {
  userId: '20000000-0000-4000-8000-000000000021', tenantId: '30000000-0000-4000-8000-000000000001',
  role: 'teacher', mustChangePassword: false, assurance: 'aal1' as const, mfaRequired: false,
};
const other = { ...holder, userId: '20000000-0000-4000-8000-000000000099' };
type Who = typeof holder;
const ok = (who: Who = holder, csrfToken = 'r'.repeat(43)) => new Response(
  JSON.stringify({ success: true, data: sessionBodyOf(who, csrfToken) }),
  { status: 200, headers: { 'Content-Type': 'application/json' } },
);
const refused = (status: number) => new Response(status === 204 ? null : JSON.stringify({ success: false }), { status });

type Answer = () => Response | Promise<Response>;
/** Per-path queues of answers; an empty queue answers 401. */
function wire() {
  const queues: Record<string, Answer[]> = { login: [], refresh: [], logout: [], status: [] };
  const sent: string[] = [];
  const fetch = vi.fn(async (url: string) => {
    const path = String(url).split('/').pop() ?? '';
    sent.push(path);
    const next = queues[path]?.shift();
    return next ? next() : refused(401);
  });
  return { queues, sent, fetch, count: (path: string) => sent.filter((p) => p === path).length };
}
function held<T>() {
  let release: (value: T) => void = () => undefined;
  const promise = new Promise<T>((resolve) => { release = resolve; });
  return { promise, release };
}

async function load() {
  vi.resetModules();
  const webSession = await import('@/lib/api/auth/web-session');
  const { getBffSessionClient } = await import('@/lib/web-session/bff-session-client');
  const { backendApi } = await import('@/lib/api/backend-api-client');
  await import('@/lib/auth/terminal-unauthorized-handler');
  return { webSession, client: getBffSessionClient(), backendApi };
}

/** The CSRF proof (`x-bp-csrf`) each API request carried, in send order. */
let csrfSent: unknown[] = [];
/** A session proof distinct from the sign-in's, as a rotation issues it. */
const rotatedProof = 's'.repeat(43);
/** API answers: each URL gets its queue of statuses (200 when exhausted). */
function api(backendApi: Awaited<ReturnType<typeof load>>['backendApi'], statuses: Record<string, number[]>) {
  backendApi.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
    csrfSent.push(config.headers.get('x-bp-csrf'));
    const status = statuses[config.url ?? '']?.shift() ?? 200;
    const response = { status, statusText: 'fixture', headers: { 'content-type': 'application/json' },
      data: { success: true, data: {} }, config };
    if (status >= 400) throw new AxiosError('denied', 'ERR_BAD_RESPONSE', config, null, response);
    return response;
  };
}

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

describe('verify (live client): a revoked session with a sign-in on the wire', () => {
  it('holds: a revoked refresh during a FAILED sign-in fences, purges, sends logout and leaves for /auth', async () => {
    const { client, backendApi } = await load();
    net.queues.login.push(() => ok());
    await expect(client.login('t@school.test', 'pw')).resolves.toMatchObject({ ok: true });
    const login = held<Response>();
    net.queues.login.push(() => login.promise);
    api(backendApi, { '/students': [401] });
    const attempt = client.login('t@school.test', 'wrong');
    await vi.waitFor(() => expect(net.count('login')).toBe(2));
    const read = backendApi.get('/students').catch((error: unknown) => error);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(net.count('refresh')).toBe(0); // shared with the sign-in while it is on the wire
    login.release(refused(401));
    await expect(attempt).resolves.toMatchObject({ ok: false, reason: 'invalid' });
    await read;
    await vi.waitFor(() => expect(assign).toHaveBeenCalledWith('/auth'));
    expect(net.count('refresh')).toBe(1);
    // The fence forgot the CSRF proof, so the cleanup's logout probes status first; the server reports the session
    // gone (401) and no POST /logout is needed (bff-session-client.ts #end).
    expect(net.count('status')).toBe(1);
    expect(net.count('logout')).toBe(0);
    expect(flushClientSessionData).toHaveBeenCalledTimes(1);
    expect(client.getState().kind).toBe('anonymous');
  });

  it('review finding (PR #816): a replay refused on the NEW session is that session\'s revocation: purged, signed out, /auth', async () => {
    const { client, backendApi } = await load();
    net.queues.login.push(() => ok());
    await client.login('t@school.test', 'pw');
    const login = held<Response>();
    net.queues.login.push(() => login.promise);
    net.queues.logout.push(() => refused(204));
    api(backendApi, { '/students': [401, 401] }); // refused on the old cookie, and again on its replay on the new one
    const rebind = client.login('t@school.test', 'pw');
    await vi.waitFor(() => expect(net.count('login')).toBe(2));
    const read = backendApi.get('/students').catch((error: unknown) => error);
    await new Promise((resolve) => setTimeout(resolve, 0));
    login.release(ok());
    await expect(rebind).resolves.toMatchObject({ ok: true });
    await read;
    await vi.waitFor(() => expect(assign).toHaveBeenCalledWith('/auth'));
    expect(flushClientSessionData).toHaveBeenCalledTimes(1);
    expect(net.count('logout')).toBe(1);
    expect(client.getState().kind).not.toBe('authenticated');
  });

  it('holds: a revoked refresh during a sign-in that REPLACES the session sends no logout and keeps the new session', async () => {
    const { client, backendApi } = await load();
    net.queues.login.push(() => ok());
    await client.login('t@school.test', 'pw');
    const login = held<Response>();
    net.queues.login.push(() => login.promise);
    api(backendApi, { '/students': [401] }); // refused on the old cookie; its replay on the new session is served
    const rebind = client.login('t@school.test', 'pw');
    await vi.waitFor(() => expect(net.count('login')).toBe(2));
    const read = backendApi.get('/students').catch((error: unknown) => error);
    await new Promise((resolve) => setTimeout(resolve, 0));
    login.release(ok());
    await expect(rebind).resolves.toMatchObject({ ok: true });
    await read;
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(net.count('logout')).toBe(0);
    expect(assign).not.toHaveBeenCalled();
    expect(client.getState()).toMatchObject({ kind: 'authenticated', principal: { userId: holder.userId } });
  });

  it('holds: a sign-in that starts while the cleanup is signing out waits for that logout and is not ended by it', async () => {
    const { client, backendApi } = await load();
    net.queues.login.push(() => ok());
    await client.login('t@school.test', 'pw');
    const probe = held<Response>(); // the cleanup's logout: with the proof fenced away it probes status first
    net.queues.status.push(() => probe.promise);
    api(backendApi, { '/students': [401] });
    const read = backendApi.get('/students').catch((error: unknown) => error);
    await vi.waitFor(() => expect(net.count('status')).toBe(1));
    net.queues.login.push(() => ok());
    const next = client.login('t@school.test', 'pw');
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(net.count('login')).toBe(1); // the new sign-in is not sent under the logout
    probe.release(refused(401)); // the revoked session is gone: the logout completes
    await expect(next).resolves.toMatchObject({ ok: true });
    await read;
    expect(net.sent.lastIndexOf('status')).toBeLessThan(net.sent.lastIndexOf('login'));
    expect(net.count('logout')).toBe(0);
    expect(client.getState()).toMatchObject({ kind: 'authenticated', principal: { userId: holder.userId } });
    // The cleanup finished its sign-out before this sign-in was sent, so it still leaves the protected page for /auth.
    expect(assign).toHaveBeenCalledWith('/auth');
  });
});

describe('verify (live client): the OPEN holder case with NO sign-in in flight', () => {
  it('kept (decided at the transport): after Q replaced P, the CLIENT still reports refreshed for a request P sent; the transport refuses the replay', async () => {
    // Nothing is in flight, so SignInFlight is not involved: the real refresh rotates Q's cookie and succeeds. The
    // refresh never learns whom the request was sent as; the transport does (the test below), so this stays.
    const { client } = await load();
    net.queues.login.push(() => ok(holder), () => ok(other));
    await client.login('p@school.test', 'pw');
    await client.login('q@school.test', 'pw');
    net.queues.refresh.push(() => ok(other));
    await expect(client.refresh()).resolves.toBe('refreshed');
    expect(net.count('refresh')).toBe(1);
  });

  it.each([
    ['Q signed in on this tab', 'login'],
    ['another tab signed in as Q (status answers Q; no sign-in counted here)', 'status'],
  ])('fixed at the transport (%s): P\'s refused read is NOT replayed as Q; the original 401 stands and Q is not purged', async (_how, via) => {
    const { client, backendApi } = await load();
    net.queues.login.push(() => ok(holder), () => ok(other));
    await client.login('p@school.test', 'pw');
    const answer = held<void>();
    const seen: Array<string | undefined> = [];
    backendApi.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      seen.push(config.url);
      if (seen.length === 1) await answer.promise; // P's read is still on the wire when Q takes the session
      const response = { status: 401, statusText: 'fixture', headers: {}, data: { success: false }, config };
      throw new AxiosError('denied', 'ERR_BAD_RESPONSE', config, null, response);
    };
    const read = backendApi.get('/students').catch((error: unknown) => error);
    await vi.waitFor(() => expect(seen).toHaveLength(1));
    if (via === 'login') await client.login('q@school.test', 'pw');
    else {
      net.queues.status.push(() => ok(other));
      await client.status();
    }
    expect(client.getState()).toMatchObject({ kind: 'authenticated', principal: { userId: other.userId } });
    net.queues.refresh.push(() => ok(other));
    answer.release();
    const error = await read;
    expect(error).toMatchObject({ response: { status: 401 }, config: { _retry: true, _sentAsUserId: holder.userId } });
    expect(net.count('refresh')).toBe(1); // the client refreshed Q's session...
    expect(seen).toEqual(['/students']); // ...but P's request was not sent again as Q
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(flushClientSessionData).not.toHaveBeenCalled();
    expect(net.count('logout')).toBe(0);
    expect(assign).not.toHaveBeenCalled();
    expect(client.getState()).toMatchObject({ kind: 'authenticated', principal: { userId: other.userId } });
  });

  it('fixed at the transport: P\'s read refused DURING Q\'s step-up shares a refreshed outcome, yet is not replayed as Q', async () => {
    // Pairs with the kept characterization in tests/auth/bff-session-revocation-during-sign-in.verify.test.ts.
    const { client, backendApi } = await load();
    net.queues.login.push(() => ok(holder), () => ok(other));
    await client.login('p@school.test', 'pw');
    const answer = held<void>();
    const seen: Array<string | undefined> = [];
    backendApi.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      seen.push(config.url);
      if (seen.length === 1) await answer.promise;
      const response = { status: 401, statusText: 'fixture', headers: {}, data: { success: false }, config };
      throw new AxiosError('denied', 'ERR_BAD_RESPONSE', config, null, response);
    };
    const read = backendApi.get('/students').catch((error: unknown) => error);
    await vi.waitFor(() => expect(seen).toHaveLength(1));
    await client.login('q@school.test', 'pw');
    const stepUp = held<Response>();
    net.queues.login.push(() => stepUp.promise);
    const reauth = client.login('q@school.test', 'pw');
    await vi.waitFor(() => expect(net.count('login')).toBe(3));
    answer.release(); // P's read is refused while Q's step-up is on the wire: its refresh shares the step-up
    await new Promise((resolve) => setTimeout(resolve, 0));
    stepUp.release(ok(other));
    await expect(reauth).resolves.toMatchObject({ ok: true });
    const error = await read;
    expect(net.count('refresh')).toBe(0); // shared with the step-up, which reported refreshed
    expect(error).toMatchObject({ response: { status: 401 }, config: { _retry: true, _sentAsUserId: holder.userId } });
    expect(seen).toEqual(['/students']);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(flushClientSessionData).not.toHaveBeenCalled();
    expect(assign).not.toHaveBeenCalled();
    expect(client.getState()).toMatchObject({ kind: 'authenticated', principal: { userId: other.userId } });
  });

  it('holds: a read sent at cold start (no holder known yet, stamp null) is replayed after its refresh', async () => {
    const { client, backendApi } = await load();
    api(backendApi, { '/students': [401] });
    net.queues.status.push(() => ok(holder)); // the refresh first reads the session's CSRF proof
    net.queues.refresh.push(() => ok(holder));
    const read = backendApi.get('/students').catch((error: unknown) => error);
    await expect(read).resolves.toMatchObject({ status: 200, config: { _sentAsUserId: null, _retry: true } });
    expect(client.getState()).toMatchObject({ kind: 'authenticated', principal: { userId: holder.userId } });
  });
});

describe('verify: settled() and a second sign-in that starts the moment the first fails', () => {
  it('holds: settled() keeps waiting for the second sign-in and resolves only when it settles', async () => {
    const { SignInFlight } = await import('@/lib/web-session/sign-in-flight');
    const flight = new SignInFlight();
    const first = held<{ ok: false; reason: 'invalid' }>();
    const second = held<{ ok: false; reason: 'invalid' }>();
    flight.track(first.promise);
    let done = false;
    const waiting = flight.settled().then(() => { done = true; });
    first.release({ ok: false, reason: 'invalid' });
    flight.track(second.promise); // the retry starts before anyone waiting on the first continues
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(done).toBe(false);
    second.release({ ok: false, reason: 'invalid' });
    await waiting;
    expect(done).toBe(true);
    expect(flight.generation()).toBe(0);
  });
});

describe('verify (live client): a sign-in that starts while a refresh is on the wire', () => {
  it('fixed (was BROKEN): a mistyped step-up during a SUCCESSFUL refresh keeps the valid session, its new CSRF proof and the page', async () => {
    // A read's access expired (401); its refresh is on the wire and will succeed. Meanwhile a step-up re-auth
    // (lib/auth/reauth.ts) is sent with a wrong password and fails BEFORE the refresh answers. The sign-in moved the
    // client epoch, but a sign-in that started is no revocation: the rotated session stands once the sign-in failed.
    const { client, backendApi } = await load();
    net.queues.login.push(() => ok());
    await client.login('t@school.test', 'pw');
    const refresh = held<Response>();
    net.queues.refresh.push(() => refresh.promise);
    net.queues.logout.push(() => refused(204));
    api(backendApi, { '/students': [401] }); // only the first send is refused; a replay would be answered 200
    const read = backendApi.get('/students').catch((error: unknown) => error);
    await vi.waitFor(() => expect(net.count('refresh')).toBe(1));
    const stepUp = client.login('t@school.test', 'wrong'); // answered 401: invalid
    await expect(stepUp).resolves.toMatchObject({ ok: false, reason: 'invalid' });
    refresh.release(ok(holder, rotatedProof)); // the rotation succeeded server-side
    await expect(read).resolves.toMatchObject({ status: 200 }); // replayed on the rotated cookie
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(net.count('logout')).toBe(0);
    expect(assign).not.toHaveBeenCalled();
    expect(flushClientSessionData).not.toHaveBeenCalled();
    expect(client.getState()).toMatchObject({ kind: 'authenticated', principal: { userId: holder.userId } });
    // The holder can still send a CSRF-protected request, with the proof the rotation issued.
    await expect(backendApi.post('/notes', {})).resolves.toMatchObject({ status: 200 });
    expect(csrfSent[csrfSent.length - 1]).toBe(rotatedProof);
  });
});

describe('verify (live client): the count is bumped before listeners hear SIGNED_IN', () => {
  it('fixed (was BROKEN): a read the new session sends on SIGNED_IN carries the NEW count, so its revocation is purged and leaves for /auth', async () => {
    const { webSession, client, backendApi } = await load();
    net.queues.login.push(() => ok());
    await client.login('t@school.test', 'pw');
    let read: Promise<unknown> | null = null;
    webSession.onWebSessionChange((event, principal) => {
      if (event === 'SIGNED_IN' && principal?.userId === other.userId && !read) {
        read = backendApi.get('/b-read').catch((error: unknown) => error); // e.g. a profile load on sign-in
      }
    });
    api(backendApi, { '/b-read': [401, 401] }); // the new session is revoked at once; its refresh is refused (401)
    net.queues.login.push(() => ok(other));
    await expect(client.login('q@school.test', 'pw')).resolves.toMatchObject({ ok: true });
    expect(read).not.toBeNull();
    await read;
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(net.count('refresh')).toBe(1);
    // The client fenced, and the terminal handler takes the answer as the NEW session's revocation (FR-018).
    await vi.waitFor(() => expect(assign).toHaveBeenCalledWith('/auth'));
    expect(flushClientSessionData).toHaveBeenCalledTimes(1);
    expect(client.getState().kind).not.toBe('authenticated');
  });
});
