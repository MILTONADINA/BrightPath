import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { sessionBodyOf } from '@/lib/web-session/bff-preprincipal-wire.fixture';
import { AxiosError, type InternalAxiosRequestConfig } from 'axios';

/**
 * Independent verification (docs/evidence/portal-session-hardening-verification-20261128.md): session interleavings
 * judged against a fake BFF that keeps a COOKIE JAR. A response's Set-Cookie lands when the response arrives, so a
 * rotation answered after a sign-in overwrites the sign-in's cookie, and the CSRF proof is checked against the
 * session the cookie holds (refresh, logout and API writes), as BffHttpPolicy derives it from the handle.
 *
 * Real BffSessionClient, web-session projection, shared transport and terminal 401 handler; only the network, the
 * local purge and the client-data flush are fakes (as in refresh-discarded-under-sign-in.test.ts).
 */
const flushClientSessionData = vi.hoisted(() => vi.fn(async () => undefined));
vi.mock('@/contexts/auth-helpers', () => ({ flushClientSessionData }));
vi.mock('@/lib/config', () => ({ getConfig: () => ({ api: { timeout: 1000 } }) }));
const purgeLocalPrivateState = vi.hoisted(() => vi.fn(async (_options: { reason: string; ownerUserId: string | null }) => undefined));
vi.mock('@/lib/web-session/local-private-state', () => ({ purgeLocalPrivateState }));

const base = { tenantId: '30000000-0000-4000-8000-000000000001', role: 'teacher', mustChangePassword: false };
const P = { ...base, userId: '20000000-0000-4000-8000-000000000021' };
const Q = { ...base, userId: '20000000-0000-4000-8000-000000000099' };
const ACCOUNTS: Record<string, typeof P> = { 'p@school.test': P, 'q@school.test': Q };
type Session = { who: typeof P; csrf: string; live: boolean };
type Gate = { stage: 'process' | 'deliver' | 'lost'; gate: Promise<void> };

function gate() {
  let open: () => void = () => undefined;
  const promise = new Promise<void>((resolve) => { open = resolve; });
  return { promise, open };
}

function bff() {
  const sessions = new Map<string, Session>();
  const holds: Record<string, Gate[]> = {};
  const forced: Record<string, number[]> = {};
  const sent: string[] = [];
  let jar: string | null = null;
  let issued = 0;
  const issue = (who: typeof P): string => {
    issued += 1;
    sessions.set(`h${issued}`, { who, csrf: `c${issued}`.padEnd(43, 'x'), live: true });
    return `h${issued}`;
  };
  const live = (handle: string | null): Session | undefined => {
    const session = handle ? sessions.get(handle) : undefined;
    return session?.live ? session : undefined;
  };
  const json = (status: number, body: unknown) => new Response(body === undefined ? null : JSON.stringify(body), {
    status, headers: { 'Content-Type': 'application/json' } });
  const answer = (s: Session) => ({ success: true, data: sessionBodyOf(s.who, s.csrf) });

  function handle(path: string, cookie: string | null, csrf: string | null, body: unknown): [Response, string | null | undefined] {
    const forcedStatus = forced[path]?.shift();
    if (forcedStatus) return [json(forcedStatus, { success: false }), undefined];
    const s = live(cookie);
    if (path === 'login') {
      const { email, password } = JSON.parse(String(body)) as { email: string; password: string };
      const who = ACCOUNTS[email];
      if (!who || password === 'wrong') return [json(401, { success: false }), undefined];
      const next = issue(who);
      return [json(200, answer(sessions.get(next) as Session)), next];
    }
    if (!s) return [json(401, { success: false }), undefined];
    if (path === 'status') return [json(200, answer(s)), undefined];
    if (csrf !== s.csrf) return [json(403, { success: false }), undefined];
    s.live = false;
    if (path === 'logout') return [new Response(null, { status: 204 }), null];
    const next = issue(s.who);
    return [json(200, answer(sessions.get(next) as Session)), next];
  }

  const fetch = vi.fn(async (url: string, init?: RequestInit) => {
    const path = String(url).split('/').pop() ?? '';
    sent.push(path);
    const cookie = jar; // attached at send
    const csrf = new Headers(init?.headers).get('x-bp-csrf');
    const hold = holds[path]?.shift();
    if (hold?.stage === 'lost') throw new TypeError('network lost');
    if (hold?.stage === 'process') await hold.gate;
    const [response, setCookie] = handle(path, cookie, csrf, init?.body);
    if (hold?.stage === 'deliver') await hold.gate;
    if (setCookie !== undefined) jar = setCookie; // lands on arrival
    return response;
  });

  return {
    fetch, sessions, forced,
    count: (path: string) => sent.filter((p) => p === path).length,
    hold(path: string, stage: Gate['stage']) {
      const g = gate();
      (holds[path] ??= []).push({ stage, gate: g.promise });
      return g.open;
    },
    seed(who: typeof P) { jar = issue(who); },
    jar: () => live(jar) ?? null,
    liveFor: (who: typeof P) => [...sessions.values()].filter((s) => s.live && s.who.userId === who.userId),
  };
}

let server: ReturnType<typeof bff>;
let apiSent: string[] = [];
const expired: Record<string, number> = {};
const heldApi: Record<string, Promise<void> | undefined> = {};

async function load(signInAs: string | null = 'p@school.test') {
  vi.resetModules();
  const { getBffSessionClient } = await import('@/lib/web-session/bff-session-client');
  const { getCsrfProof } = await import('@/lib/web-session/csrf-proof');
  const { backendApi } = await import('@/lib/api/backend-api-client');
  await import('@/lib/auth/terminal-unauthorized-handler');
  backendApi.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
    const url = config.url ?? '';
    apiSent.push(url);
    const session = server.jar(); // the cookie at send
    const csrf = config.headers.get('x-bp-csrf');
    if (heldApi[url]) await heldApi[url];
    const write = (config.method ?? 'get').toLowerCase() !== 'get';
    let status = session ? 200 : 401;
    if (expired[url]) { expired[url] -= 1; status = 401; }
    else if (session && write && csrf !== session.csrf) status = 403;
    const response = { status, statusText: 'fixture', headers: { 'content-type': 'application/json' },
      data: status === 403 ? { success: false, error: { code: 'FORBIDDEN' } }
        : { success: true, data: { userId: session?.who.userId ?? null } }, config };
    if (status >= 400) throw new AxiosError('denied', 'ERR_BAD_RESPONSE', config, null, response);
    return response;
  };
  const client = getBffSessionClient();
  if (signInAs) await expect(client.login(signInAs, 'pw')).resolves.toMatchObject({ ok: true });
  return { client, backendApi, getCsrfProof };
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));
const originalLocation = window.location;
let assign: ReturnType<typeof vi.fn>;

/**
 * Authenticated: the cookie holds that principal's live session and the proof is the one it accepts. Otherwise the
 * cookie holds no live session (nothing signed out or fenced is left running in this browser).
 */
function expectCoherent(client: Awaited<ReturnType<typeof load>>['client'], proof: string | null) {
  const state = client.getState();
  const jar = server.jar();
  if (state.kind === 'authenticated') {
    expect(jar?.who.userId).toBe(state.principal.userId);
    expect(proof).toBe(jar?.csrf);
  } else {
    expect(jar).toBeNull();
  }
}

beforeEach(() => {
  sessionStorage.clear();
  localStorage.clear();
  flushClientSessionData.mockClear();
  purgeLocalPrivateState.mockClear();
  apiSent = [];
  for (const key of Object.keys(expired)) delete expired[key];
  for (const key of Object.keys(heldApi)) delete heldApi[key];
  assign = vi.fn();
  Object.defineProperty(window, 'location', { configurable: true, value: { pathname: '/dashboard', assign } });
  server = bff();
  vi.stubGlobal('fetch', server.fetch);
});
afterEach(() => {
  Object.defineProperty(window, 'location', { configurable: true, value: originalLocation });
  vi.unstubAllGlobals();
});

describe('a refresh 200 that lands AFTER a sign-in replaced the session (its Set-Cookie wins the jar)', () => {
  it("P's rotation lands after Q signed in: Q's tab never runs on P's live cookie; P's rotated session is revoked", async () => {
    const { client, backendApi, getCsrfProof } = await load();
    expired['/students'] = 1;
    const deliver = server.hold('refresh', 'deliver');
    const read = backendApi.get('/students').catch((error: unknown) => error);
    await vi.waitFor(() => expect(server.count('refresh')).toBe(1));
    await expect(client.login('q@school.test', 'pw')).resolves.toMatchObject({ ok: true });
    deliver(); // P's rotated cookie overwrites Q's
    await expect(read).resolves.toMatchObject({ response: { status: 401 } }); // never replayed as Q
    await vi.waitFor(() => expectCoherent(client, getCsrfProof()));
    expect(server.liveFor(P)).toHaveLength(0);
    expect(apiSent.filter((url) => url === '/students')).toHaveLength(1);
  });

  it('a same-principal re-sign-in: the rotation landed last, so the proof is the one the cookie accepts', async () => {
    const { client, backendApi, getCsrfProof } = await load();
    expired['/students'] = 1;
    const deliver = server.hold('refresh', 'deliver');
    const read = backendApi.get('/students').catch((error: unknown) => error);
    await vi.waitFor(() => expect(server.count('refresh')).toBe(1));
    await expect(client.login('p@school.test', 'step-up')).resolves.toMatchObject({ ok: true });
    deliver();
    await read;
    await settle();
    expect(client.getState()).toMatchObject({ kind: 'authenticated', principal: { userId: P.userId } });
    expectCoherent(client, getCsrfProof());
    await expect(backendApi.post('/notes', {})).resolves.toMatchObject({ status: 200 });
    expect(server.count('logout')).toBe(0);
  });
});

describe('a refresh and a sign-out', () => {
  it('a rotation discarded under a failed step-up, then a logout: the logout carries the rotation proof and revokes it', async () => {
    const { client, backendApi, getCsrfProof } = await load();
    expired['/students'] = 1;
    const deliver = server.hold('refresh', 'deliver');
    const read = backendApi.get('/students').catch((error: unknown) => error);
    await vi.waitFor(() => expect(server.count('refresh')).toBe(1));
    const loginAnswer = server.hold('login', 'deliver');
    const stepUp = client.login('p@school.test', 'wrong');
    await vi.waitFor(() => expect(server.count('login')).toBe(2));
    const out = client.logout();
    loginAnswer();
    await stepUp;
    deliver();
    await expect(out).resolves.toBe('revoked');
    await read;
    expect(server.liveFor(P)).toHaveLength(0);
    expect(server.jar()).toBeNull();
    expectCoherent(client, getCsrfProof());
  });

  it('a 401 during a logout does not rotate the cookie being revoked (the logout is processed after the rotation)', async () => {
    const { client, backendApi, getCsrfProof } = await load();
    const processLogout = server.hold('logout', 'process');
    const out = client.logout();
    await vi.waitFor(() => expect(server.count('logout')).toBe(1));
    expired['/students'] = 1;
    const read = backendApi.get('/students').catch((error: unknown) => error);
    await settle();
    processLogout();
    await expect(out).resolves.toBe('revoked');
    await read;
    await settle();
    expect(server.count('refresh')).toBe(0);
    expect(server.liveFor(P)).toHaveLength(0);
    expectCoherent(client, getCsrfProof());
  });

  it('after an UNCONFIRMED logout a 401 does not bring the session back: the logout is completed instead', async () => {
    const { client, backendApi, getCsrfProof } = await load();
    server.hold('logout', 'lost');
    server.hold('logout', 'lost');
    await expect(client.logout()).resolves.toBe('unconfirmed');
    expired['/students'] = 1;
    await backendApi.get('/students').catch((error: unknown) => error);
    await settle();
    expect(client.getState().kind).not.toBe('authenticated');
    expect(server.count('refresh')).toBe(0);
    expect(server.liveFor(P)).toHaveLength(0);
    expectCoherent(client, getCsrfProof());
  });

  it('after a terminal 401 purged a revoked session, a later refresh never signs it back in', async () => {
    const { client, backendApi, getCsrfProof } = await load();
    for (const s of server.liveFor(P)) s.live = false; // revoked server-side
    await backendApi.get('/students').catch((error: unknown) => error);
    await vi.waitFor(() => expect(assign).toHaveBeenCalledWith('/auth'));
    expect(flushClientSessionData).toHaveBeenCalledTimes(1);
    await expect(client.refresh()).resolves.toBe('reauth_required');
    expect(client.getState().kind).not.toBe('authenticated');
    expectCoherent(client, getCsrfProof());
  });
});

describe('two refreshes with a failed sign-in between them', () => {
  it.each([['after', true], ['before', false]])(
    'the first rotation lands %s the sign-in failed: both stand, the last proof is used, nothing is signed out',
    async (_order, failFirst) => {
      const { client, backendApi, getCsrfProof } = await load();
      expired['/students'] = 1;
      const deliver = server.hold('refresh', 'deliver');
      const first = backendApi.get('/students');
      await vi.waitFor(() => expect(server.count('refresh')).toBe(1));
      const loginAnswer = server.hold('login', 'deliver');
      const stepUp = client.login('p@school.test', 'wrong');
      await vi.waitFor(() => expect(server.count('login')).toBe(2));
      if (failFirst) { loginAnswer(); await stepUp; deliver(); } else { deliver(); await settle(); loginAnswer(); await stepUp; }
      await expect(first).resolves.toMatchObject({ status: 200 });
      expired['/classes'] = 1;
      await expect(backendApi.get('/classes')).resolves.toMatchObject({ status: 200 });
      expect(server.count('refresh')).toBe(2);
      expectCoherent(client, getCsrfProof());
      await expect(backendApi.post('/notes', {})).resolves.toMatchObject({ status: 200 });
      expect(server.count('logout')).toBe(0);
      expect(flushClientSessionData).not.toHaveBeenCalled();
    },
  );
});

describe('whom a refused request was sent as (cookieSession.mayReplay)', () => {
  it('sent as P while the state was `unavailable` (status lost): never replayed as Q, Q kept', async () => {
    const { client, backendApi } = await load();
    server.forced.status = [503];
    await client.status();
    expect(client.getState().kind).toBe('unavailable');
    const answer = gate();
    heldApi['/students'] = answer.promise;
    expired['/students'] = 1;
    const read = backendApi.get('/students').catch((error: unknown) => error);
    await vi.waitFor(() => expect(apiSent).toContain('/students'));
    await expect(client.login('q@school.test', 'pw')).resolves.toMatchObject({ ok: true });
    delete heldApi['/students'];
    answer.open();
    await expect(read).resolves.toMatchObject({ response: { status: 401 } });
    await settle();
    expect(apiSent.filter((url) => url === '/students')).toHaveLength(1);
    expect(client.getState()).toMatchObject({ kind: 'authenticated', principal: { userId: Q.userId } });
    expect(server.count('logout')).toBe(0);
    expect(flushClientSessionData).not.toHaveBeenCalled();
  });

  it("sent as P while `unavailable`, then ANOTHER TAB signed in as Q (no sign-in here, no generation change): not replayed", async () => {
    const { client, backendApi } = await load();
    server.forced.status = [503];
    await client.status();
    const answer = gate();
    heldApi['/students'] = answer.promise;
    expired['/students'] = 1;
    const read = backendApi.get('/students').catch((error: unknown) => error);
    await vi.waitFor(() => expect(apiSent).toContain('/students'));
    server.seed(Q); // the other tab's sign-in replaced the shared cookie
    await client.status();
    expect(client.getState()).toMatchObject({ kind: 'authenticated', principal: { userId: Q.userId } });
    delete heldApi['/students'];
    answer.open();
    await expect(read).resolves.toMatchObject({ response: { status: 401 } });
    await settle();
    expect(apiSent.filter((url) => url === '/students')).toHaveLength(1);
    expect(client.getState()).toMatchObject({ kind: 'authenticated', principal: { userId: Q.userId } });
    expect(flushClientSessionData).not.toHaveBeenCalled();
  });

  it("sent at cold start on a previous page's cookie (null stamp), refused after Q signed in: never replayed as Q", async () => {
    server.seed(P);
    const { client, backendApi } = await load(null);
    const answer = gate();
    heldApi['/students'] = answer.promise;
    expired['/students'] = 1;
    const read = backendApi.get('/students').catch((error: unknown) => error);
    await vi.waitFor(() => expect(apiSent).toContain('/students'));
    await expect(client.login('q@school.test', 'pw')).resolves.toMatchObject({ ok: true });
    delete heldApi['/students'];
    answer.open();
    await expect(read).resolves.toMatchObject({ response: { status: 401 } });
    await settle();
    expect(apiSent.filter((url) => url === '/students')).toHaveLength(1);
    expect(client.getState()).toMatchObject({ kind: 'authenticated', principal: { userId: Q.userId } });
    expect(server.count('logout')).toBe(0);
  });

  it('a cold-start read refused with no sign-in in between is still replayed once on the rotated cookie', async () => {
    server.seed(P);
    const { backendApi } = await load(null);
    expired['/students'] = 1;
    await expect(backendApi.get('/students')).resolves.toMatchObject({ status: 200, data: { userId: P.userId } });
    expect(apiSent.filter((url) => url === '/students')).toHaveLength(2);
  });
});

describe('another tab rotated the shared cookie (cross-tab CSRF proof, ADR-005)', () => {
  it('a write sent with the stale proof is refused by the BFF; the proof is re-derived from the status and the next write succeeds', async () => {
    const { client, backendApi, getCsrfProof } = await load();
    const stale = getCsrfProof();
    server.seed(P); // the other tab's refresh rotated the handle behind this tab's back
    expect(stale).not.toBe(server.jar()?.csrf);
    await expect(backendApi.post('/notes', {})).rejects.toMatchObject({ name: 'ReplayReconcileRequiredError' });
    expect(apiSent.filter((url) => url === '/notes')).toHaveLength(1); // never a blind write replay
    expect(getCsrfProof()).toBe(server.jar()?.csrf);
    await expect(backendApi.post('/notes', {})).resolves.toMatchObject({ status: 200 });
    expectCoherent(client, getCsrfProof());
    expect(server.count('logout')).toBe(0);
  });
});

describe('a sign-in answered after a sign-out began (ADR-005: sign-out ends the browser session)', () => {
  it('the sign-in 200 lands after the logout: its session is revoked, never left live behind an anonymous tab', async () => {
    const { client, getCsrfProof } = await load();
    const loginAnswer = server.hold('login', 'deliver');
    const signIn = client.login('q@school.test', 'pw');
    await vi.waitFor(() => expect(server.count('login')).toBe(2));
    await expect(client.logout()).resolves.toBe('revoked'); // P's session revoked; the jar is empty
    loginAnswer(); // Q's Set-Cookie lands now
    await expect(signIn).resolves.toMatchObject({ ok: false });
    await vi.waitFor(() => expect(server.liveFor(Q)).toHaveLength(0));
    expect(server.jar()).toBeNull();
    expect(client.getState().kind).not.toBe('authenticated');
    expectCoherent(client, getCsrfProof());
  });
});

describe('a cold-start sign-in while the bootstrap status read is still in flight', () => {
  it('waits for the read, so the previous principal is purged as principal-changed before the new one renders', async () => {
    server.seed(P); // the previous page's cookie; this page's status read has not answered yet
    const { client } = await load(null);
    const answer = server.hold('status', 'deliver');
    const bootstrap = client.status();
    await vi.waitFor(() => expect(server.count('status')).toBe(1));
    const signIn = client.login('q@school.test', 'pw');
    answer();
    await expect(signIn).resolves.toMatchObject({ ok: true });
    await bootstrap;
    expect(purgeLocalPrivateState).toHaveBeenCalledWith({ reason: 'principal-changed', ownerUserId: P.userId });
    expect(client.getState()).toMatchObject({ kind: 'authenticated', principal: { userId: Q.userId } });
  });
});
