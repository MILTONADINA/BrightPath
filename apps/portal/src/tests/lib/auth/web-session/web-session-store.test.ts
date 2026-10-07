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
  const store = (channel: ConstructorParameters<typeof WebSessionStore>[1] = null) =>
    new WebSessionStore(createWebSessionApi(backend.fetch), channel);

  beforeEach(() => {
    backend = new FakeBffBackend();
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

  it('treats a revoked session as signed out at the next refresh', async () => {
    const tab = store();
    await tab.login(EMAIL, PASSWORD);
    backend.revokeCurrent();
    expect(await tab.refresh()).toBe(false);
    expect(tab.snapshot()).toEqual({ status: 'signed-out', principal: null });
  });
});
