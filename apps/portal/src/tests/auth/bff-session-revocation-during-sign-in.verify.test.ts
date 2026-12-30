/**
 * Independent verification (b16) of 3b3c82e95b / 94bbba3e13: SignInFlight.sharedRefresh, against the real
 * BffSessionClient. Feature 42 FR-012/FR-018: a revoked session must still fence and purge; a refused request is
 * replayed on a new cookie only for the principal the session held.
 *
 * Titles starting "BROKEN (characterization)" pin what the code does TODAY where the verifier judges it wrong; the
 * verification report names each one. A fix must flip that expectation, never delete it.
 *
 * Fix (CTO, 2026-11-27): a sign-in that fails or rejects no longer absorbs the refresh; the real refresh runs after
 * it. Titles starting "fixed (was BROKEN)" are the flipped expectations. The one formerly marked OPEN is the same on
 * dev with no sign-in in flight (a refresh has never known which principal a refused request was sent as); it is
 * now decided where the transport replays the request (kept below, retitled "kept (decided at the transport)").
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createBffSessionClient } from '@/lib/web-session/bff-session-client';
import { SignInFlight } from '@/lib/web-session/sign-in-flight';
import { clearCsrfProof } from '@/lib/web-session/csrf-proof';
import type { BffLoginResult, BffRefreshOutcome } from '@/lib/web-session/bff-session-types';
import { answerBodyOf, statusBodyOf, subjectRefOf } from '@/lib/web-session/bff-preprincipal-wire.fixture';

const holder = { userId: '20000000-0000-4000-8000-000000000021', tenantId: '30000000-0000-4000-8000-000000000001',
  role: 'teacher', mustChangePassword: false };
const other = { ...holder, userId: '20000000-0000-4000-8000-000000000099' };
type Who = typeof holder;
/** ADR-007 §7: sign-in and refresh answer the reference and the CSRF value; status answers the principal. */
const json = (status: number, who: Who = holder, read: 'answer' | 'status' = 'answer') => new Response(
  JSON.stringify(status === 200
    ? { success: true, data: read === 'status' ? statusBodyOf(who, 'r'.repeat(43)) : answerBodyOf(who, 'r'.repeat(43)) }
    : { success: false }),
  { status },
);
const holderPrincipal = { ...holder, subjectReference: subjectRefOf(holder.userId) };
const flag = () => ({ value: false, get() { return this.value; }, set(v: boolean) { this.value = v; } });
const sentTo = (fetch: ReturnType<typeof vi.fn>, path: string) =>
  fetch.mock.calls.filter(([url]) => String(url).endsWith(path)).length;

/**
 * Login answers come from `logins` in order (status, principal); the LAST login is held until released.
 * Refresh is always refused 401: the session the page holds has been revoked server-side.
 */
function revokedWire(logins: Array<[number, Who?]>) {
  let release: (() => void) | null = null;
  let n = 0;
  let current: Who = holder; // whose cookie the browser holds: the status read names it
  const fetch = vi.fn(async (url: string) => {
    if (url.endsWith('/login')) {
      const [status, who] = logins[n] ?? [401];
      n += 1;
      if (n === logins.length) await new Promise<void>((resolve) => { release = resolve; });
      if (status === 200) current = who ?? holder;
      return json(status, who);
    }
    if (url.endsWith('/refresh')) return json(401);
    return json(200, current, 'status');
  });
  return { fetch, release: () => release?.() };
}

async function signedInThenSecondLogin(logins: Array<[number, Who?]>) {
  const wire = revokedWire([[200, holder], ...logins]);
  const purge = vi.fn(async () => undefined);
  const client = createBffSessionClient({ fetch: wire.fetch, purge, pendingLogout: flag() });
  const first = client.login('teacher@school.test', 'password');
  await vi.waitFor(() => expect(sentTo(wire.fetch, '/login')).toBe(1));
  if (logins.length === 0) wire.release();
  await expect(first).resolves.toMatchObject({ ok: true });
  return { wire, purge, client };
}

beforeEach(() => { clearCsrfProof(); sessionStorage.clear(); });

describe('verify: revocation answered while a sign-in is in flight', () => {
  it('baseline holds: with no sign-in in flight a revoked refresh fences, purges the holder and reports reauth_required', async () => {
    const { wire, purge, client } = await signedInThenSecondLogin([]);
    await expect(client.refresh()).resolves.toBe('reauth_required');
    expect(sentTo(wire.fetch, '/refresh')).toBe(1);
    expect(client.getState().kind).toBe('reauth_required');
    expect(purge).toHaveBeenCalledWith('reauth', holder.userId);
  });

  it('fixed (was BROKEN): a FAILED sign-in in flight does not absorb the revoked refresh; it is sent, fenced and the holder purged', async () => {
    const { wire, purge, client } = await signedInThenSecondLogin([[401]]);
    const attempt = client.login('teacher@school.test', 'wrong-password'); // e.g. reauth.ts step-up, wrong password
    await vi.waitFor(() => expect(sentTo(wire.fetch, '/login')).toBe(2));
    const refresh = client.refresh(); // a background read on the revoked cookie drew 401
    wire.release();
    await expect(attempt).resolves.toMatchObject({ ok: false, reason: 'invalid' });
    await expect(refresh).resolves.toBe('reauth_required');
    // The failed sign-in replaced nothing, so the refresh ran for real once it settled: sent, refused, fenced.
    expect(sentTo(wire.fetch, '/refresh')).toBe(1);
    expect(purge).toHaveBeenCalledWith('reauth', holder.userId);
    expect(client.getState().kind).toBe('reauth_required');
  });

  it('after that failed sign-in the client stays fenced: a further refresh sends nothing and reports reauth_required', async () => {
    const { wire, purge, client } = await signedInThenSecondLogin([[401]]);
    const attempt = client.login('teacher@school.test', 'wrong-password');
    await vi.waitFor(() => expect(sentTo(wire.fetch, '/login')).toBe(2));
    const absorbed = client.refresh();
    wire.release();
    await attempt;
    await absorbed;
    await expect(client.refresh()).resolves.toBe('reauth_required');
    expect(sentTo(wire.fetch, '/refresh')).toBe(1);
    expect(purge).toHaveBeenCalledTimes(1);
    expect(purge).toHaveBeenCalledWith('reauth', holder.userId);
    expect(client.getState().kind).toBe('reauth_required');
  });

  it('holds: a DIFFERENT principal signing in during the revoked refresh gets reauth_required, and the holder is purged as principal-changed', async () => {
    const { wire, purge, client } = await signedInThenSecondLogin([[200, other]]);
    const next = client.login('someone.else@school.test', 'password');
    await vi.waitFor(() => expect(sentTo(wire.fetch, '/login')).toBe(2));
    const refresh = client.refresh();
    wire.release();
    await expect(next).resolves.toMatchObject({ ok: true, principal: { userId: other.userId } });
    await expect(refresh).resolves.toBe('reauth_required');
    expect(purge).toHaveBeenCalledWith('principal-changed', holder.userId);
    expect(client.getState()).toMatchObject({ kind: 'authenticated', principal: { userId: other.userId } });
  });

  it('holds: with no prior holder (lastPrincipalId null) a refresh during a successful first sign-in is never refreshed', async () => {
    const wire = revokedWire([[200, holder]]);
    const client = createBffSessionClient({ fetch: wire.fetch, purge: async () => undefined, pendingLogout: flag() });
    const signIn = client.login('teacher@school.test', 'password');
    await vi.waitFor(() => expect(sentTo(wire.fetch, '/login')).toBe(1));
    const refresh = client.refresh();
    wire.release();
    await expect(signIn).resolves.toMatchObject({ ok: true });
    await expect(refresh).resolves.toBe('reauth_required');
  });

  it('kept (decided at the transport): holderId is the CURRENT holder, so the client reports refreshed; the transport refuses the replay', async () => {
    // P holds; Q signs in (completes, P is purged); Q signs in again (step-up). A request still in flight from P's
    // cookie is refused during Q's second sign-in: the client reports refreshed, and the transport refuses to replay
    // it as Q because it was stamped as sent by P (lib/auth/sent-as-principal.ts). The transport-level proof is
    // "fixed at the transport: P's read refused DURING Q's step-up" in tests/lib/api/terminal-unauthorized-live-client.
    const { wire, client } = await signedInThenSecondLogin([[200, other], [200, other]]);
    // The second entry is the held one; the first Q sign-in answers at once.
    await expect(client.login('q@school.test', 'password')).resolves.toMatchObject({ ok: true });
    const stepUp = client.login('q@school.test', 'password');
    await vi.waitFor(() => expect(sentTo(wire.fetch, '/login')).toBe(3));
    const refreshForPRequest = client.refresh();
    wire.release();
    await stepUp;
    await expect(refreshForPRequest).resolves.toBe('refreshed');
  });
});

describe('verify: an in-flight sign-in that REJECTS', () => {
  it('fixed (was BROKEN): sharedRefresh resolves an outcome: the real refresh runs after the rejected sign-in', async () => {
    const flight = new SignInFlight();
    const failure = new Error('purge failed');
    const realRefresh = vi.fn(async (): Promise<BffRefreshOutcome> => 'reauth_required');
    const signIn = flight.track(Promise.reject<BffLoginResult>(failure));
    const shared = flight.sharedRefresh(subjectRefOf(holder.userId), realRefresh);
    expect(realRefresh).not.toHaveBeenCalled();
    await expect(signIn).rejects.toBe(failure);
    await expect(shared).resolves.toBe('reauth_required');
    expect(realRefresh).toHaveBeenCalledTimes(1);
  });

  it('a rejected sign-in replaced nothing: the generation stays, settled() resolves and the flight clears', async () => {
    const flight = new SignInFlight();
    const signIn = flight.track(Promise.reject<BffLoginResult>(new Error('x')));
    await expect(flight.settled()).resolves.toBeUndefined();
    await signIn.catch(() => undefined);
    expect(flight.generation()).toBe(0);
    expect(flight.sharedRefresh(subjectRefOf(holder.userId), async () => 'reauth_required')).toBeNull();
  });

  it('tracking a sign-in never counts it; replaced() does, at once; settled() waits for the one on the wire', async () => {
    const flight = new SignInFlight();
    let answer: (result: BffLoginResult) => void = () => undefined;
    const refused = flight.track(Promise.resolve<BffLoginResult>({ ok: false, reason: 'invalid' }));
    await refused;
    expect(flight.generation()).toBe(0);
    await flight.track(Promise.resolve<BffLoginResult>({ ok: true, principal: holderPrincipal }));
    expect(flight.generation()).toBe(0); // the client counts it (replaced()), never the tracking
    const accepted = flight.track(new Promise<BffLoginResult>((resolve) => { answer = resolve; }));
    let seen: number | null = null;
    const waiting = flight.settled().then(() => {
      seen = flight.generation();
    });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(seen).toBeNull(); // settled() is still waiting: the sign-in is on the wire
    expect(flight.generation()).toBe(0); // and nothing is replaced yet
    expect(flight.replaced('epoch')).toBe('epoch'); // the success answer arrives: counted before anything else
    expect(flight.generation()).toBe(1);
    answer({ ok: true, principal: holderPrincipal });
    await waiting;
    expect(seen).toBe(1);
    await expect(accepted).resolves.toMatchObject({ ok: true });
  });
});
