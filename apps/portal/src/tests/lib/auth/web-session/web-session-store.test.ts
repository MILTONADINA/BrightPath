/**
 * INV-SEC-028 / ADR-005 AUTH-WEB-AC-001 unit canaries for the portal's
 * in-memory web session (login, reload after access expiry, refresh,
 * cross-tab rotation, logout). The backend is a fake (web-session-fake-backend);
 * these are portal-contract canaries, not browser evidence.
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { createWebSessionApi } from '@/lib/auth/web-session/api';
import { parseWebSession } from '@/lib/auth/web-session/contract';
import { WebSessionStore } from '@/lib/auth/web-session/store';
import {
  CANARIES,
  channelPair,
  csrfFor,
  EMAIL,
  EMAIL_CONFIRMED_AT,
  FakeBffBackend,
  JWT_SHAPE,
  OTHER_EMAIL,
  OTHER_USER_ID,
  PASSWORD,
  PROVIDER_ACCESS_CANARY,
  scriptReadableState,
  USER_ID,
} from './web-session-fake-backend';

const settle = () => new Promise((done) => setTimeout(done, 5));

function expectNoProviderCredential(...state: unknown[]): void {
  const visible = scriptReadableState() + JSON.stringify(state);
  for (const canary of CANARIES) expect(visible).not.toContain(canary);
  expect(visible).not.toMatch(JWT_SHAPE);
}

describe('web-session store (INV-SEC-028, AUTH-WEB-AC-001 unit canaries)', () => {
  let backend: FakeBffBackend;
  /** Every re-read delay a store asked for; `onSleep` lets a test act during one. */
  let delays: number[] = [];
  let onSleep: () => Promise<void> | void = () => undefined;
  const sleep = async (ms: number) => {
    delays.push(ms);
    await onSleep();
  };
  const store = (channel: ConstructorParameters<typeof WebSessionStore>[1] = null) =>
    new WebSessionStore(createWebSessionApi(backend.fetch), channel, sleep);

  beforeEach(() => {
    backend = new FakeBffBackend();
    delays = [];
    onSleep = () => undefined;
    localStorage.clear();
    sessionStorage.clear();
  });

  it('signs in, holds only the allowlisted principal, and writes nothing script-readable', async () => {
    backend.leakTokens = true; // a backend defect adding credential fields
    const tab = store();
    expect(await tab.bootstrap()).toBe('signed-out');
    expect(await tab.login(EMAIL, PASSWORD)).toBe('signed-in');
    expect(tab.snapshot()).toEqual({
      status: 'signed-in',
      principal: {
        userId: USER_ID,
        email: EMAIL,
        tenantId: expect.any(String),
        scope: 'tenant',
        mustChangePassword: false,
        emailConfirmedAt: EMAIL_CONFIRMED_AT,
      },
    });
    expect(await tab.getCsrfToken()).toBe(csrfFor(backend.jar!));
    expectNoProviderCredential(tab.snapshot(), tab, await tab.getCsrfToken());
    expect(scriptReadableState()).toBe(JSON.stringify(['']));
  });

  it('copies only allowlisted projection fields, whatever else the response carries', () => {
    const parsed = parseWebSession({
      success: true,
      data: {
        principal: {
          userId: USER_ID,
          email: EMAIL,
          tenantId: null,
          scope: 'identity',
          mustChangePassword: false,
          emailConfirmedAt: null,
          app_metadata: { role: 'admin' },
        },
        csrfToken: 'A'.repeat(43),
        accessExpiresAt: '2026-10-07T00:05:00.000Z',
        idleExpiresAt: '2026-10-07T00:10:00.000Z',
        expiresAt: '2026-10-07T01:00:00.000Z',
        accessToken: PROVIDER_ACCESS_CANARY,
      },
    });
    expect(parsed && Object.keys(parsed).sort()).toEqual(
      ['accessExpiresAt', 'csrfToken', 'expiresAt', 'idleExpiresAt', 'principal'].sort(),
    );
    expect(JSON.stringify(parsed)).not.toContain(PROVIDER_ACCESS_CANARY);
    expect(JSON.stringify(parsed)).not.toContain('app_metadata');
    // Each case is a complete session that differs from a valid one only in
    // its principal, so a rejection can only come from the principal check.
    const valid = { userId: USER_ID, email: EMAIL, tenantId: null, scope: 'identity', mustChangePassword: false };
    const session = (principal: unknown) => ({
      principal,
      csrfToken: 'A'.repeat(43),
      accessExpiresAt: '2026-10-07T00:05:00.000Z',
      idleExpiresAt: '2026-10-07T00:10:00.000Z',
      expiresAt: '2026-10-07T01:00:00.000Z',
    });
    expect(parseWebSession(session({ ...valid, emailConfirmedAt: null }))?.principal).toEqual({
      ...valid,
      emailConfirmedAt: null,
    });
    expect(
      parseWebSession(session({ ...valid, emailConfirmedAt: EMAIL_CONFIRMED_AT }))?.principal
        .emailConfirmedAt,
    ).toBe(EMAIL_CONFIRMED_AT);
    for (const bad of [
      { userId: 'not-a-uuid' },
      { ...valid, scope: 'tenant', emailConfirmedAt: null },
      // The confirmation instant is required: absence must never read as "unconfirmed".
      valid,
      { ...valid, emailConfirmedAt: 'yesterday' },
      { ...valid, emailConfirmedAt: 0 },
    ]) {
      expect(parseWebSession(session(bad))).toBeNull();
    }
  });

  it('keeps identity-opaque, throttled and unavailable outcomes distinct and never falls back', async () => {
    const tab = store();
    expect(await tab.login(EMAIL, 'wrong')).toBe('invalid');
    expect(await tab.login('nobody@school.example', PASSWORD)).toBe('invalid');
    backend.available = false; // backend runtime disabled: 503
    expect(await tab.login(EMAIL, PASSWORD)).toBe('unavailable');
    expect(await tab.bootstrap()).toBe('unavailable');
    expect(tab.snapshot()).toEqual({ status: 'unavailable', principal: null });
    expect(backend.calls.every((call) => call.route !== 'refresh')).toBe(true);
    expectNoProviderCredential(tab.snapshot());
  });

  it('restores a reloaded tab after access expiry through the CSRF probe and refresh', async () => {
    await store().login(EMAIL, PASSWORD);
    const original = backend.jar;
    backend.accessExpired = true; // `current` now 401s
    const reloaded = store(); // a page reload: no in-memory state survives
    expect(await reloaded.bootstrap()).toBe('signed-in');
    expect(backend.calls.slice(-3).map((call) => call.route)).toEqual(['current', 'csrf', 'refresh']);
    expect(backend.jar).not.toBe(original);
    expect(await reloaded.getCsrfToken()).toBe(csrfFor(backend.jar!));
    expectNoProviderCredential(reloaded.snapshot());
  });

  it('refreshes single-flight: concurrent callers share one rotation', async () => {
    const tab = store();
    await tab.login(EMAIL, PASSWORD);
    const results = await Promise.all([tab.refresh(), tab.refresh(), tab.refresh()]);
    expect(results).toEqual([true, true, true]);
    expect(backend.routeCount('refresh')).toBe(1);
    expect(await tab.getCsrfToken()).toBe(csrfFor(backend.jar!));
  });

  it('follows a rotation made by another tab instead of treating its stale CSRF as sign-out', async () => {
    const [channelA, channelB] = channelPair();
    const tabA = store(channelA);
    const tabB = store(channelB);
    await tabA.login(EMAIL, PASSWORD);
    await settle();
    expect(tabB.snapshot().status).toBe('signed-in');
    const staleInB = await tabB.getCsrfToken();
    expect(await tabA.refresh()).toBe(true);
    // Before B hears the notice, its own refresh with the stale CSRF is refused
    // by the server and B re-reads the shared cookie's fresh session.
    expect(await tabB.refresh()).toBe(true);
    expect(staleInB).not.toBe(csrfFor(backend.jar!));
    expect(await tabB.getCsrfToken()).toBe(csrfFor(backend.jar!));
    await settle();
    expect(tabB.snapshot()).toEqual(tabA.snapshot());
  });

  it('switches identity when another tab signs in as someone else', async () => {
    const [channelA, channelB] = channelPair();
    const tabA = store(channelA);
    const tabB = store(channelB);
    await tabA.login(EMAIL, PASSWORD);
    await settle();
    await tabB.login(OTHER_EMAIL, PASSWORD);
    await settle();
    expect(tabA.currentUserId()).toBe(OTHER_USER_ID);
    expect(tabB.currentUserId()).toBe(OTHER_USER_ID);
  });

  it('reports signed out only after the server confirms revocation, and tells other tabs', async () => {
    const [channelA, channelB] = channelPair();
    const tabA = store(channelA);
    const tabB = store(channelB);
    await tabA.login(EMAIL, PASSWORD);
    await settle();
    backend.available = false;
    expect(await tabA.logout()).toBe(false);
    expect(tabA.snapshot().status).toBe('signed-in');
    backend.available = true;
    expect(await tabA.logout()).toBe(true);
    expect(backend.jar).toBeNull();
    expect(tabA.snapshot()).toEqual({ status: 'signed-out', principal: null });
    await settle();
    expect(tabB.snapshot()).toEqual({ status: 'signed-out', principal: null });
    expect(await tabA.bootstrap()).toBe('signed-out');
  });

  /** Every notification a listener sees, as the status it reads at that moment. */
  function observe(tab: WebSessionStore): string[] {
    const seen: string[] = [];
    tab.subscribe(() => seen.push(tab.snapshot().status));
    return seen;
  }

  it('never publishes signed-out while recovering a cross-tab rotation it lost', async () => {
    // No channel: B has not heard A's notice when its own refresh is refused.
    const tabA = store();
    const tabB = store();
    await tabA.login(EMAIL, PASSWORD);
    expect(await tabB.bootstrap()).toBe('signed-in');
    const seen = observe(tabB);
    expect(await tabA.refresh()).toBe(true);
    expect(await tabB.refresh()).toBe(true);
    expect(backend.calls.slice(-2).map((call) => call.route)).toEqual(['refresh', 'current']);
    // Same principal throughout: listeners (and their client-data flush) never fire.
    expect(seen).toEqual([]);
    expect(await tabB.getCsrfToken()).toBe(csrfFor(backend.jar!));
  });

  it('never publishes signed-out while a reload recovers an expired access token', async () => {
    await store().login(EMAIL, PASSWORD);
    backend.accessExpired = true;
    const reloaded = store();
    const seen = observe(reloaded);
    expect(await reloaded.bootstrap()).toBe('signed-in');
    expect(seen).toEqual(['signed-in']);
  });

  it('lets a reload that loses the refresh claim to another reloaded tab adopt the winner', async () => {
    await store().login(EMAIL, PASSWORD);
    backend.accessExpired = true;
    // The winner's provider call is slow: its row stays REFRESHING meanwhile.
    const held = backend.holdNextRefresh();
    onSleep = () => held.release();
    // Backstop: a loser that never waits must fail on its outcome, not hang.
    const backstop = setTimeout(() => void held.release(), 50);
    const [first, second] = [store(), store()];
    const seen = [observe(first), observe(second)];
    const outcomes = await Promise.all([first.bootstrap(), second.bootstrap()]);
    clearTimeout(backstop);
    expect(outcomes).toEqual(['signed-in', 'signed-in']);
    expect(backend.routeCount('refresh')).toBe(2); // one rotation, one refused claim
    expect(delays).toEqual([250]); // the loser waited once, the first 250 ms step
    expect(seen).toEqual([['signed-in'], ['signed-in']]);
    expect(await first.getCsrfToken()).toBe(csrfFor(backend.jar!));
    expect(await second.getCsrfToken()).toBe(csrfFor(backend.jar!));
  });

  it("waits out another tab's in-flight rotation instead of publishing signed-out", async () => {
    const tabA = store();
    const tabB = store();
    await tabA.login(EMAIL, PASSWORD);
    expect(await tabB.bootstrap()).toBe('signed-in');
    const seen = observe(tabB);
    // A claims (row REFRESHING until its slow provider call returns); B's own
    // refresh and its first re-read are both answered 401 meanwhile.
    const held = backend.holdNextRefresh();
    const rotation = tabA.refresh();
    onSleep = () => held.release();
    expect(await tabB.refresh()).toBe(true);
    expect(await rotation).toBe(true);
    expect(backend.calls.slice(-4).map((call) => call.route)).toEqual([
      'refresh', // A, held
      'refresh', // B: 401, the row is REFRESHING
      'current', // B: 401 while A is held
      'current', // B, after one bounded wait: A's rotated session
    ]);
    expect(delays).toEqual([250]); // one bounded wait, the first 250 ms step
    expect(seen).toEqual([]); // same principal: no notification, no flush
    expect(await tabB.getCsrfToken()).toBe(csrfFor(backend.jar!));
  });

  it('settles a refused principal read (403, e.g. a retired-key cookie) as signed out', async () => {
    await store().login(EMAIL, PASSWORD);
    backend.refused.add('current');
    const reloaded = store();
    const seen = observe(reloaded);
    expect(await reloaded.bootstrap()).toBe('signed-out');
    expect(seen).toEqual(['signed-out']);
    expect(backend.routeCount('refresh')).toBe(0);
  });

  it('publishes signed-out once, only after a refused refresh is confirmed by the principal read', async () => {
    const tab = store();
    await tab.login(EMAIL, PASSWORD);
    const seen = observe(tab);
    backend.refused.add('refresh');
    backend.refused.add('current');
    expect(await tab.refresh()).toBe(false);
    expect(backend.calls.slice(-2).map((call) => call.route)).toEqual(['refresh', 'current']);
    expect(delays).toEqual([]); // a 403 principal read is final at once
    expect(seen).toEqual(['signed-out']);
  });

  it('keeps the session through a refresh outage instead of treating it as sign-out', async () => {
    const tab = store();
    await tab.login(EMAIL, PASSWORD);
    const seen = observe(tab);
    backend.available = false;
    expect(await tab.refresh()).toBe(false);
    expect(seen).toEqual([]);
    expect(tab.snapshot().status).toBe('signed-in');
  });

  it('sends every transition request same-origin, uncached and without following redirects', async () => {
    const tab = store();
    await tab.bootstrap();
    await tab.login(EMAIL, PASSWORD);
    await tab.refresh();
    await tab.logout();
    expect(new Set(backend.calls.map((call) => call.route))).toEqual(
      new Set(['current', 'csrf', 'login', 'refresh', 'logout']),
    );
    for (const call of backend.calls) {
      expect(call).toMatchObject({
        credentials: 'same-origin',
        cache: 'no-store',
        redirect: 'error',
      });
    }
  });

  it('treats a revoked session as signed out once the bounded re-read schedule is exhausted', async () => {
    const tab = store();
    await tab.login(EMAIL, PASSWORD);
    const seen = observe(tab);
    backend.revokeCurrent();
    expect(await tab.refresh()).toBe(false);
    expect(delays).toEqual([250, 500, 1000, 2000, 4000]);
    expect(backend.calls.slice(-7).map((call) => call.route)).toEqual([
      'refresh',
      'current',
      'current',
      'current',
      'current',
      'current',
      'current',
    ]);
    expect(seen).toEqual(['signed-out']);
    expect(tab.snapshot()).toEqual({ status: 'signed-out', principal: null });
  });
});
