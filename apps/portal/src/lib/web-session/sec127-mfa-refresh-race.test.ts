import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { __resetWebSessionForTests, currentCsrfToken } from '@/lib/api/auth/web-session';
import { getBffSessionClient } from './bff-session-client';
import { enrollMfaFactor, replaceMfaFactor } from './bff-ceremonies-client';
import { answerBodyOf, statusBodyOf } from './bff-preprincipal-wire.fixture';

const FACTOR = '00000000-0000-4000-8000-000000000001';
const OLD = 'C'.repeat(43);
const ROTATED = 'R'.repeat(43);
const principal = {
  userId: FACTOR, tenantId: FACTOR, role: 'school_admin', mustChangePassword: false,
  assurance: 'aal2', mfaRequired: false,
};
const response = (body: unknown) => new Response(JSON.stringify(body), {
  status: 200, headers: { 'Content-Type': 'application/json' },
});
function deferred() {
  let resolve: (value: Response) => void = () => { throw new Error('not initialized'); };
  const promise = new Promise<Response>((done) => { resolve = done; });
  return { promise, resolve };
}
beforeEach(() => { __resetWebSessionForTests(); });
afterEach(() => { vi.unstubAllGlobals(); __resetWebSessionForTests(); });


/** Hold refresh's stage-two status, so its pre-rotation answer arrives last. */
async function refreshAcrossRotation(status = 200) {
  const stale = deferred();
  let started: () => void = () => { throw new Error('not initialized'); };
  const refreshReading = new Promise<void>((resolve) => { started = resolve; });
  let reads = 0;
  const calls: RequestInit[] = [];
  vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
    calls.push(init);
    const path = String(input);
    if (path.endsWith('/refresh')) return response(answerBodyOf(principal, OLD));
    if (path.endsWith('/status')) {
      reads += 1;
      if (reads === 2) { started(); return stale.promise; }
      if (reads === 3) return new Response(JSON.stringify(statusBodyOf(principal, ROTATED)), { status });
      return response(statusBodyOf(principal, reads === 1 ? OLD : 'N'.repeat(43)));
    }
    return response({
      factor_ref: FACTOR, otpauth_uri: 'otpauth://totp/Test?secret=AAAA',
      expires_at: '2099-01-01T00:00:00.000Z',
    });
  }));
  const client = getBffSessionClient();
  await client.status();
  const refreshing = client.refresh();
  await refreshReading;
  return { client, refreshing, stale, calls, reads: () => reads };
}

describe('SEC-127 refresh completion across MFA rotation', () => {
  it.each(['verify', 'enrol', 'replace'] as const)(
    '%s rotation discards a refresh that resolves last', async (ceremony) => {
      const { client, refreshing, stale, calls, reads } = await refreshAcrossRotation();
      if (ceremony === 'enrol') {
        expect(await enrollMfaFactor(FACTOR)).toMatchObject({ ok: true });
      } else if (ceremony === 'replace') {
        expect(await replaceMfaFactor(FACTOR, FACTOR)).toMatchObject({ ok: true });
      }
      // All three journeys reconcile their successful verification through this boundary.
      const reconciling = client.reconcileMfaVerification(false, ROTATED);
      void reconciling.catch(() => undefined);
      expect(reads()).toBe(3); // Must not join the pre-rotation refresh.
      await reconciling;
      expect(currentCsrfToken()).toBe(ROTATED);
      expect(client.getState().kind).toBe('authenticated');
      stale.resolve(response(statusBodyOf({ ...principal, assurance: 'aal1' }, OLD)));
      await expect(refreshing).resolves.toBe('reauth_required');
      expect(currentCsrfToken()).toBe(ROTATED);
      expect(client.getState()).toMatchObject({ kind: 'authenticated', principal: { assurance: 'aal2' } });
      for (const init of calls) {
        expect(init.credentials).toBe('include');
        expect(new Headers(init.headers).has('authorization')).toBe(false);
      }
    },
  );

  it('adopts a refresh started after rotation even while the old refresh is pending', async () => {
    const { client, refreshing, stale, reads } = await refreshAcrossRotation();
    const reconciling = client.reconcileMfaVerification(false, ROTATED);
    void reconciling.catch(() => undefined);
    expect(reads()).toBe(3);
    await reconciling;
    const current = client.refresh();
    expect(current).not.toBe(refreshing);
    await expect(current).resolves.toBe('refreshed');
    expect(currentCsrfToken()).toBe('N'.repeat(43));
    stale.resolve(response(statusBodyOf(principal, OLD)));
    await refreshing;
    expect(currentCsrfToken()).toBe('N'.repeat(43));
    expect(client.getState().kind).toBe('authenticated');
  });

  it.each([401, 503])('failed post-rotation status (%s) cannot resurrect the old session', async (status) => {
    const { client, refreshing, stale, reads } = await refreshAcrossRotation(status);
    const reconciling = client.reconcileMfaVerification(false, ROTATED);
    const rejected = expect(reconciling).rejects.toThrow();
    expect(reads()).toBe(3);
    await rejected;
    expect(currentCsrfToken()).toBeNull();
    expect(client.getState().kind).not.toBe('authenticated');
    stale.resolve(response(statusBodyOf(principal, OLD)));
    await expect(refreshing).resolves.toBe('reauth_required');
    expect(currentCsrfToken()).toBeNull();
    expect(client.getState().kind).not.toBe('authenticated');
  });
});
