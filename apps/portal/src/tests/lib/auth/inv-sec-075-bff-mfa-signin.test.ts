/**
 * INV-SEC-075: the portal's two-step sign-in uses only the cookie-session MFA
 * routes, which the backend admits before the second factor. The native
 * bearer ceremony (/auth/mfa/*) is not admitted for the portal; on staging the
 * sign-in step called it and got 503, so no admin could finish signing in.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { followUpStatus, sessionBodyOf } from '@/lib/web-session/bff-preprincipal-wire.fixture';
import { __resetWebSessionForTests, webSessionLogin, webSessionMfa } from '@/lib/api/auth/web-session';
import { CSRF_HEADER, WEB_SESSION_BASE } from '@/lib/api/auth/web-session-helpers';

const CSRF = 'c'.repeat(43);
const REF_A = '0b8f6a52-3c1e-4c5a-9d55-8f0f2b1c7a10';
const REF_B = '1c9f7b63-4d2f-4d6b-8e66-9a1f3c2d8b21';
const PRINCIPAL = {
  userId: '20000000-0000-4000-8000-000000000001',
  tenantId: '30000000-0000-4000-8000-000000000001',
  role: 'admin',
  mustChangePassword: false,
};

type Call = { path: string; init: RequestInit };
let calls: Call[];
const ok = (data: unknown) =>
  new Response(JSON.stringify({ success: true, data }), { status: 200, headers: { 'Content-Type': 'application/json' } });

beforeEach(() => {
  __resetWebSessionForTests();
  calls = [];
  // ADR-007 §7: the status read after a sign-in answer repeats that session (not recorded in `calls`).
  vi.stubGlobal(
    'fetch',
    followUpStatus(async (url: string, init?: RequestInit) => {
      const path = url.slice(WEB_SESSION_BASE.length);
      calls.push({ path, init: init ?? {} });
      if (path === '/auth/web-session/mfa/factors') {
        return ok([{ factor_ref: REF_A }, { factor_ref: 'not-a-uuid' }, { factor_ref: REF_B, secret: 'x' }]);
      }
      if (path === '/auth/web-session/mfa/challenge') return ok({ status: 'VERIFIED' });
      if (path === '/auth/web-session/mfa/enroll') return ok({ factor_ref: REF_A, otpauth_uri: 'otpauth://test' });
      return ok(sessionBodyOf(PRINCIPAL, CSRF));
    }),
  );
});

describe('INV-SEC-075 portal two-step sign-in transport', () => {
  it('SEC-127 enrolls through the BFF with only an intent and projects the factor reference', async () => {
    await webSessionLogin('admin@school.example', 'pw');
    expect(await webSessionMfa.enroll('Work phone', 'intent-1')).toEqual({
      factor_id: REF_A, otpauth_uri: 'otpauth://test',
    });
    const call = calls[calls.length - 1] as Call;
    expect(call.path).toBe('/auth/web-session/mfa/enroll');
    expect(JSON.parse(String(call.init.body))).toEqual({ intent_id: 'intent-1' });
    expect(new Headers(call.init.headers).get(CSRF_HEADER)).toBe(CSRF);
    expect(new Headers(call.init.headers).has('Authorization')).toBe(false);
  });
  it('lists factors from the cookie-session route and keeps only UUID references', async () => {
    await webSessionLogin('admin@school.example', 'pw');
    const factors = await webSessionMfa.factors();
    expect(calls[calls.length - 1]?.path).toBe('/auth/web-session/mfa/factors');
    expect(calls[calls.length - 1]?.init.method).toBe('GET');
    expect(factors).toEqual([
      { factor_id: REF_A, friendly_name: null, verified: true },
      { factor_id: REF_B, friendly_name: null, verified: true },
    ]);
  });

  it('challenges through the cookie-session route with factor_ref and the CSRF proof', async () => {
    await webSessionLogin('admin@school.example', 'pw');
    await webSessionMfa.challenge(REF_A, '123456');
    const call = calls[calls.length - 1] as Call;
    expect(call.path).toBe('/auth/web-session/mfa/challenge');
    expect(call.init.method).toBe('POST');
    expect(JSON.parse(String(call.init.body))).toEqual({ factor_ref: REF_A, code: '123456' });
    expect(new Headers(call.init.headers).get(CSRF_HEADER)).toBe(CSRF);
  });

  it('never calls the native bearer ceremony from the sign-in step', async () => {
    await webSessionLogin('admin@school.example', 'pw');
    await webSessionMfa.factors();
    await webSessionMfa.challenge(REF_A, '123456');
    expect(calls.some((c) => c.path.startsWith('/auth/mfa/'))).toBe(false);
  });
});

describe('INV-SEC-075 sign-in step transport (bffMfaTransport)', () => {
  it('sends the challenge to the cookie-session route with factor_ref and no intent_id', async () => {
    const { bffMfaTransport } = await import('@/components/auth-ceremonies/mfa/mfa-transport');
    await webSessionLogin('admin@school.example', 'pw');
    await bffMfaTransport.challenge(REF_A, '123456', 'intent:abcdefgh');
    const call = calls[calls.length - 1] as Call;
    expect(call.path).toBe('/auth/web-session/mfa/challenge');
    expect(JSON.parse(String(call.init.body))).toEqual({ factor_ref: REF_A, code: '123456' });
    expect(new Headers(call.init.headers).get(CSRF_HEADER)).toBe(CSRF);
  });
});
