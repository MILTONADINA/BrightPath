// INV-VERIFY-024-TOPOLOGY: Verifies the ceremony screens and BFF ceremonies client keep no import wiring to provider Auth, passkey or OAuth libraries.
/**
 * Feature 42 US-42.1 (AC BP-BLUEPRINT-0112-AC-001) and FR-010: the portal MFA
 * enrolment, challenge and replacement run only through the NestJS ceremony
 * (`/api/v1/auth/web-session/mfa/enroll|verify|replace`), bound to the current
 * BFF session by cookie + session-bound CSRF proof. Bodies never name a user,
 * tenant or session; a missing proof fails closed before any request; a TOTP
 * code is never replayed; there is no SMS or email fallback.
 */
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  enrollMfaFactor,
  normalizeTotpInput,
  parseMfaEnrolment,
  replaceMfaFactor,
  verifyMfaFactor,
} from './bff-ceremonies-client';
import { clearCsrfProof, getCsrfProof, setCsrfProof } from './csrf-proof';
import { STATUS_THROTTLE_RETRIES } from './status-throttle-retry';

const CSRF = 'C'.repeat(43);
const INTENT = '6f1c2a3b-4d5e-4f60-8a7b-9c0d1e2f3a4b';
const FACTOR = '1b2c3d4e-5f60-4a7b-8c9d-0e1f2a3b4c5d';
const ROTATED_CSRF = 'R'.repeat(43);
const STATUS = {
  principal: {
    userId: FACTOR,
    tenantId: null,
    role: 'admin',
    mustChangePassword: false,
    assurance: 'aal2',
    mfaRequired: false,
    subjectReference: 'S'.repeat(43),
  },
  csrfToken: ROTATED_CSRF,
};
const ENROLMENT = {
  factor_ref: FACTOR,
  otpauth_uri: 'otpauth://totp/BrightPath:staff?secret=JBSWY3DPEHPK3PXP&issuer=BrightPath',
  expires_at: new Date(Date.now() + 900_000).toISOString(),
};

type Call = { url: string; init: RequestInit };

function fetchReturning(status: number, body: unknown = {}) {
  const calls: Call[] = [];
  const fn = vi.fn(async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    if (status === 0) throw new TypeError('network');
    return new Response(JSON.stringify(body), {
      status, headers: { 'Content-Type': 'application/json' },
    });
  });
  return { fn, calls };
}

const headers = (c: Call) => c.init.headers as Record<string, string>;
const body = (c: Call) => JSON.parse(String(c.init.body)) as Record<string, unknown>;

describe('US-42.1 MFA ceremonies stay inside NestJS', () => {
  beforeEach(() => setCsrfProof(CSRF));
  afterEach(() => clearCsrfProof());

  it('enrol posts only the intent with cookie + CSRF and no Authorization', async () => {
    const { fn, calls } = fetchReturning(200, ENROLMENT);
    const result = await enrollMfaFactor(INTENT, fn);
    expect(result.ok && result.value.factorRef).toBe(FACTOR);
    expect(result.ok && result.value.secret).toBe('JBSWY3DPEHPK3PXP');
    expect(calls[0].url).toBe('/api/v1/auth/web-session/mfa/enroll');
    expect(calls[0].init.credentials).toBe('include');
    expect(new Headers(calls[0].init.headers).get('x-bp-csrf')).toBe(CSRF);
    expect(headers(calls[0]).Authorization).toBeUndefined();
    expect(body(calls[0])).toEqual({ intent_id: INTENT });
  });

  it('verify posts factor_ref and code only', async () => {
    const calls: Call[] = [];
    const fn = vi.fn(async (url: string, init: RequestInit) => {
      calls.push({ url, init });
      return new Response(
        JSON.stringify(
          url.endsWith('/status') ? STATUS : { status: 'ACTIVATED', sessions_revoked: false }
        )
      );
    });
    const result = await verifyMfaFactor(FACTOR, '123456', fn);
    expect(result).toEqual({ ok: true, value: { status: 'ACTIVATED', sessionsRevoked: false } });
    expect(calls[0].url).toBe('/api/v1/auth/web-session/mfa/verify');
    expect(Object.keys(body(calls[0])).sort()).toEqual(['code', 'factor_ref']);
  });

  it("verification rotation continuity: the second enrolment uses the current handle's CSRF", async () => {
    let cookieRotated = false;
    const statuses: number[] = [];
    const fetcher = vi.fn(async (url: string, init: RequestInit) => {
      let status = 200;
      let response: unknown;
      if (url.endsWith('/mfa/verify')) {
        cookieRotated = true;
        response = { status: 'ACTIVATED', sessions_revoked: false };
      } else if (url.endsWith('/status') && init.method === 'GET') {
        response = STATUS;
      } else {
        const expected = cookieRotated ? ROTATED_CSRF : CSRF;
        status = new Headers(init.headers).get('x-bp-csrf') === expected ? 200 : 403;
        response = ENROLMENT;
      }
      statuses.push(status);
      return new Response(JSON.stringify(response), { status });
    });
    expect(await verifyMfaFactor(FACTOR, '123456', fetcher)).toEqual({
      ok: true,
      value: { status: 'ACTIVATED', sessionsRevoked: false },
    });
    const next = await enrollMfaFactor(INTENT, fetcher);
    console.log(
      `VERIFICATION_CONTINUITY rotation=${cookieRotated} ok=${next.ok} statuses=${statuses.join(',')} csrfCurrent=${getCsrfProof() === ROTATED_CSRF}`
    );
    expect(next.ok).toBe(true);
    expect(getCsrfProof()).toBe(ROTATED_CSRF);
    expect(statuses).toEqual([200, 200, 200]);
    expect(fetcher.mock.calls.map(([url]) => url.split('/').pop())).toEqual([
      'verify',
      'status',
      'enroll',
    ]);
    expect(fetcher.mock.calls[1][1]).toMatchObject({
      method: 'GET',
      credentials: 'include',
      cache: 'no-store',
      redirect: 'error',
    });
    expect(new Headers(fetcher.mock.calls[1][1].headers).has('x-bp-csrf')).toBe(false);
  });

  it.each([
    [0, 'offline'],
    [200, 'rejected'],
    [401, 'reauth'],
    [403, 'rejected'],
    [429, 'throttled'],
    [503, 'degraded'],
  ])('verification cannot continue when post-rotation status is %s', async (status, failure) => {
    vi.useFakeTimers();
    try {
      const fetcher = vi.fn(async (url: string) => {
        if (url.endsWith('/mfa/verify'))
          return new Response(JSON.stringify({ status: 'ACTIVATED', sessions_revoked: false }));
        if (status === 0) throw new TypeError('network');
        return new Response(JSON.stringify({ csrfToken: 'malformed' }), { status });
      });
      const verifying = verifyMfaFactor(FACTOR, '123456', fetcher);
      await vi.runAllTimersAsync();
      expect(await verifying).toEqual({ ok: false, failure });
      expect(getCsrfProof()).toBeNull();
      // INV-SEC-197: a 429 re-read is retried within bounds before it is reported; other answers are final.
      const reads = status === 429 ? 1 + STATUS_THROTTLE_RETRIES : 1;
      expect(fetcher.mock.calls.map(([url]) => url.split('/').pop())).toEqual([
        'verify',
        ...Array<string>(reads).fill('status'),
      ]);
      expect(await enrollMfaFactor(INTENT, fetcher)).toEqual({ ok: false, failure: 'reauth' });
      expect(fetcher).toHaveBeenCalledTimes(1 + reads);
    } finally {
      vi.useRealTimers();
    }
  });

  it('verification waits for the rotated proof before reporting success', async () => {
    let releaseStatus: (response: Response) => void = () => {
      throw new Error('status not started');
    };
    const pendingStatus = new Promise<Response>((resolve) => {
      releaseStatus = resolve;
    });
    const fetcher = vi.fn(async (url: string) =>
      url.endsWith('/status')
        ? pendingStatus
        : new Response(JSON.stringify({ status: 'ACTIVATED', sessions_revoked: false }))
    );
    let settled = false;
    const outcome = verifyMfaFactor(FACTOR, '123456', fetcher).then((result) => {
      settled = true;
      return result;
    });
    await vi.waitFor(() => expect(fetcher).toHaveBeenCalledTimes(2));
    expect(settled).toBe(false);
    expect(getCsrfProof()).toBeNull();
    releaseStatus(new Response(JSON.stringify(STATUS)));
    expect(await outcome).toMatchObject({ ok: true });
    expect(getCsrfProof()).toBe(ROTATED_CSRF);
  });

  it('replacement revocation does not attempt a status read or retain the proof', async () => {
    const { fn } = fetchReturning(200, { status: 'REPLACED', sessions_revoked: true });
    expect(await verifyMfaFactor(FACTOR, '123456', fn)).toEqual({
      ok: true,
      value: { status: 'REPLACED', sessionsRevoked: true },
    });
    expect(fn).toHaveBeenCalledTimes(1);
    expect(getCsrfProof()).toBeNull();
  });

  it('replace posts factor_ref and intent and maps a missing step-up', async () => {
    const { fn, calls } = fetchReturning(403, { error: { code: 'AUTH.ELEVATION.REQUIRED' } });
    const result = await replaceMfaFactor(FACTOR, INTENT, fn);
    expect(result).toEqual({ ok: false, failure: 'elevation_required' });
    expect(calls[0].url).toBe('/api/v1/auth/web-session/mfa/replace');
    expect(body(calls[0])).toEqual({ factor_ref: FACTOR, intent_id: INTENT });
  });

  it('INV-SEC-274: replace answered with the registered disabled refusal (404) reads as disabled, not degraded', async () => {
    const { fn } = fetchReturning(404, {
      error: { code: 'RELEASE.OPERATION.DISABLED', message: 'This operation is not available.' },
    });
    const result = await replaceMfaFactor(FACTOR, INTENT, fn);
    expect(result).toEqual({ ok: false, failure: 'disabled' });
  });

  it('no CSRF proof means no request and a fresh sign-in', async () => {
    clearCsrfProof();
    const { fn } = fetchReturning(200, ENROLMENT);
    expect(await enrollMfaFactor(INTENT, fn)).toEqual({ ok: false, failure: 'reauth' });
    expect(fn).not.toHaveBeenCalled();
  });

  it.each([
    ['AUTH.MFA.VERIFICATION_FAILED', 401, 'code_invalid'],
    ['AUTH.MFA.BUDGET_EXHAUSTED', 429, 'throttled'],
    ['AUTH.MFA.BINDING_MISMATCH', 403, 'binding_mismatch'],
    ['AUTH.MFA.FACTOR_NOT_PENDING', 409, 'not_pending'],
    ['AUTH.CEREMONY.UNAVAILABLE', 503, 'degraded'],
  ])('code %s maps to %s', async (code, status, failure) => {
    const { fn } = fetchReturning(status, { error: { code } });
    expect(await verifyMfaFactor(FACTOR, '123456', fn)).toEqual({ ok: false, failure });
  });

  it('a 401 without a ceremony code ends the session state', async () => {
    const { fn } = fetchReturning(401, {});
    expect(await verifyMfaFactor(FACTOR, '123456', fn)).toEqual({ ok: false, failure: 'reauth' });
  });

  it('a lost verify response is not replayed', async () => {
    const { fn } = fetchReturning(0);
    expect(await verifyMfaFactor(FACTOR, '123456', fn)).toEqual({ ok: false, failure: 'offline' });
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('a malformed enrolment body is rejected', () => {
    expect(parseMfaEnrolment({ ...ENROLMENT, otpauth_uri: 'https://evil.example/x' })).toBeNull();
    expect(parseMfaEnrolment({ ...ENROLMENT, factor_ref: 'nope' })).toBeNull();
    expect(
      parseMfaEnrolment({ ...ENROLMENT, otpauth_uri: 'otpauth://totp/x?issuer=a' })
    ).toBeNull();
  });

  it('TOTP input accepts pasted codes with spaces', () => {
    expect(normalizeTotpInput('123 456')).toBe('123456');
    expect(normalizeTotpInput(' 12-34-56-78 ')).toBe('123456');
  });

  it('ceremony screens import no provider Auth and offer no SMS, email, OAuth or passkey path', () => {
    const dir = resolve(__dirname, '../../components/web-session');
    const files = [
      'CeremonyShell.tsx',
      'LinkCompletionForm.tsx',
      'MfaCeremonyPanel.tsx',
      'RecoveryRequestCard.tsx',
      'StepUpDialog.tsx',
      'TotpCodeField.tsx',
      '../../lib/web-session/bff-ceremonies-client.ts',
    ];
    for (const file of files) {
      const source = readFileSync(join(dir, file), 'utf8');
      expect(source).not.toMatch(/supabase/i);
      expect(source).not.toMatch(
        /signInWith|verifyOtp|navigator\.credentials|localStorage|sessionStorage/
      );
      expect(source).not.toMatch(/Authorization/);
      // No passkey or OAuth client library is imported either (title: no passkey or OAuth path).
      expect(source).not.toMatch(
        /import[^;]*['"](?:@simplewebauthn\/[^'"]+|firebase(?:\/[^'"]+)?|@react-oauth\/[^'"]+)['"]/
      );
    }
  });
});
