import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  __resetWebSessionForTests, currentCsrfToken, webSessionMfa, webSessionStatus,
} from '@/lib/api/auth/web-session';
import { getBffSessionClient } from './bff-session-client';

const FACTOR = '00000000-0000-4000-8000-000000000001';
const OLD = 'C'.repeat(43);
const ROTATED = 'R'.repeat(43);
const principal = {
  userId: FACTOR, tenantId: FACTOR, role: 'school_admin', mustChangePassword: false,
  assurance: 'aal2', mfaRequired: false, subjectReference: 'S'.repeat(43),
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

describe('SEC-127 pre-rotation status completion', () => {
  it.each(['before', 'after'] as const)('cannot restore the old proof %s verification resolves', async (order) => {
    const stale = deferred();
    const verifyReply = deferred();
    let reads = 0;
    const mutations: RequestInit[] = [];
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
      const path = String(input);
      if (path.endsWith('/status')) {
        reads += 1;
        if (reads === 2) return stale.promise;
        return response({ principal, csrfToken: reads === 1 ? OLD : 'F'.repeat(43) });
      }
      if (path.endsWith('/verify')) return verifyReply.promise;
      mutations.push(init);
      return response({ factor_ref: FACTOR, otpauth_uri: 'otpauth://totp/Test' });
    }));
    await webSessionStatus();
    const oldRead = webSessionStatus();
    expect(reads).toBe(2);
    const verifying = webSessionMfa.verify(FACTOR, '123456');
    verifyReply.resolve(response({ status: 'ACTIVATED', sessions_revoked: false, csrfToken: ROTATED }));
    if (order === 'before') {
      // Let the verify response be consumed while the pre-rotation read is still pending.
      await new Promise<void>((done) => { setTimeout(done, 0); });
      stale.resolve(response({ principal, csrfToken: OLD }));
      await oldRead;
    } else {
      // A fresh post-rotation read must allow verify to finish without joining the old read.
      await vi.waitFor(() => { expect(reads).toBe(3); });
    }
    await verifying;
    expect(currentCsrfToken()).toBe(ROTATED);
    await webSessionMfa.enroll('Backup', 'idem-0001');
    expect(new Headers(mutations[0].headers).get('x-bp-csrf')).toBe(ROTATED);
    stale.resolve(response({ principal, csrfToken: OLD }));
    await oldRead;
    expect(currentCsrfToken()).toBe(ROTATED);
    expect(reads).toBe(3);
  });

  it.each([503, 200])('failed fresh status (%s) discards the proof without replaying verification', async (status) => {
    const stale = deferred();
    let reads = 0;
    let verifies = 0;
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
      if (String(input).endsWith('/status')) {
        reads += 1;
        if (reads === 1) return response({ principal, csrfToken: OLD });
        if (reads === 2) return stale.promise;
        return new Response(JSON.stringify({ csrfToken: ROTATED }), { status });
      }
      verifies += 1;
      return response({ status: 'ACTIVATED', sessions_revoked: false, csrfToken: ROTATED });
    }));
    await webSessionStatus();
    const oldRead = webSessionStatus();
    await expect(webSessionMfa.verify(FACTOR, '123456')).rejects.toThrow();
    expect(currentCsrfToken()).toBeNull();
    stale.resolve(response({ principal, csrfToken: OLD }));
    if (status === 503) await expect(oldRead).rejects.toMatchObject({ status: 503 });
    else await expect(oldRead).resolves.toBeNull();
    expect(currentCsrfToken()).toBeNull();
    expect(reads).toBe(3);
    expect(verifies).toBe(1);
  });

  it('does not report success for a malformed rotated proof', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => response({
      status: 'ACTIVATED', sessions_revoked: false, csrfToken: 'test-token-1',
    })));
    await expect(webSessionMfa.verify(FACTOR, '123456')).rejects.toThrow();
    expect(currentCsrfToken()).toBeNull();
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it.each([false, true])('revocation fences pending status with authenticated=%s', async (authenticated) => {
    const stale = deferred();
    let reads = 0;
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
      if (String(input).endsWith('/status')) {
        reads += 1;
        return authenticated && reads === 1 ? response({ principal, csrfToken: OLD }) : stale.promise;
      }
      return response({ status: 'ACTIVATED', sessions_revoked: true });
    }));
    if (authenticated) await webSessionStatus();
    const oldRead = webSessionStatus();
    await expect(webSessionMfa.verify(FACTOR, '123456')).resolves.toMatchObject({ reauthentication_required: true });
    expect(currentCsrfToken()).toBeNull();
    stale.resolve(response({ principal, csrfToken: OLD }));
    await oldRead;
    expect(currentCsrfToken()).toBeNull();
    expect(getBffSessionClient().getState().kind).toBe('reauth_required');
    expect(reads).toBe(authenticated ? 2 : 1);
  });
});
