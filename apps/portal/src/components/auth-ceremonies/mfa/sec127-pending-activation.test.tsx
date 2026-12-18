import { act, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useProviderMfaCeremony } from '@/hooks/useProviderMfaCeremony';
import { __resetWebSessionForTests, currentCsrfToken, currentWebSessionPrincipal, webSessionStatus } from '@/lib/api/auth/web-session';
import { setCsrfProof } from '@/lib/web-session/csrf-proof';
import { bffMfaTransport, sharedWebSessionMfaTransport } from './mfa-transport';
import { MfaEnrolPanel } from './MfaEnrolPanel';

vi.mock('qrcode', () => ({
  toDataURL: vi.fn(async () => 'data:image/png;base64,QUFBQQ=='),
  default: { toDataURL: vi.fn(async () => 'data:image/png;base64,QUFBQQ==') },
}));
const FACTOR = '00000000-0000-4000-8000-000000000001';
const CSRF = 'C'.repeat(43);
const ROTATED_CSRF = 'R'.repeat(43);
const statusBody = {
  principal: {
    userId: FACTOR, tenantId: FACTOR, role: 'school_admin', mustChangePassword: false,
    assurance: 'aal2', mfaRequired: false, subjectReference: 'S'.repeat(43),
  },
  csrfToken: ROTATED_CSRF,
};

function server(options: { refusal?: boolean; statusFailure?: boolean; revoked?: boolean } = {}) {
  let pending = false;
  const calls: { path: string; init: RequestInit }[] = [];
  vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const path = String(input);
    calls.push({ path, init });
    let body: unknown;
    let status = 200;
    if (path.endsWith('/mfa/enroll')) {
      pending = true;
      body = { factor_ref: FACTOR, otpauth_uri: 'otpauth://totp/Test?secret=AAAA&issuer=Test' };
    } else if (path.endsWith('/mfa/verify')) {
      expect(pending).toBe(true);
      expect(JSON.parse(String(init.body))).toEqual({ factor_ref: FACTOR, code: '123456' });
      if (options.refusal) {
        status = 403;
        body = { code: 'AUTH.MFA.VERIFICATION_FAILED' };
      } else {
        pending = false;
        body = { status: 'ACTIVATED', sessions_revoked: options.revoked ?? false, csrfToken: ROTATED_CSRF };
      }
    } else if (path.endsWith('/status')) {
      status = options.statusFailure ? 503 : 200;
      body = statusBody;
    } else {
      status = 403;
      body = { code: 'AUTH.MFA.VERIFICATION_FAILED' };
    }
    return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
  }));
  return calls;
}

beforeEach(() => {
  __resetWebSessionForTests();
  setCsrfProof(CSRF);
});
afterEach(() => {
  vi.unstubAllGlobals();
  __resetWebSessionForTests();
});

describe.each([['production', bffMfaTransport], ['shared', sharedWebSessionMfaTransport]] as const)(
  'SEC-127 pending-factor activation: %s transport', (_name, transport) => {
    it('enrols then activates through verify and adopts session/CSRF rotation before the next enrolment', async () => {
      const calls = server();
      const { result } = renderHook(() => useProviderMfaCeremony({ transport }));
      await act(async () => { expect((await result.current.enroll('Phone')).ok).toBe(true); });
      await act(async () => { expect((await result.current.verify(FACTOR, '123456')).ok).toBe(true); });
      expect(currentCsrfToken()).toBe(ROTATED_CSRF);
      expect(currentWebSessionPrincipal()).toMatchObject({ assurance: 'aal2', mfaRequired: false });
      await act(async () => { await result.current.enroll('Backup'); });
      expect(calls.map((call) => call.path)).toEqual([
        '/api/v1/auth/web-session/mfa/enroll', '/api/v1/auth/web-session/mfa/verify',
        '/api/v1/auth/web-session/status', '/api/v1/auth/web-session/mfa/enroll',
      ]);
      expect(new Headers(calls[3].init.headers).get('x-bp-csrf')).toBe(ROTATED_CSRF);
      for (const call of calls) {
        expect(call.init.credentials).toBe('include');
        expect(new Headers(call.init.headers).has('Authorization')).toBe(false);
      }
    });
  },
);

it('the real panel activates PENDING enrolment without calling the ACTIVE-factor challenge', async () => {
  const calls = server();
  const verified = vi.fn();
  function Panel() {
    const ceremony = useProviderMfaCeremony();
    return <MfaEnrolPanel ceremony={ceremony} mode="add" onVerified={verified} />;
  }
  render(<Panel />);
  fireEvent.change(screen.getByLabelText(/Authenticator name/i), { target: { value: 'Phone' } });
  fireEvent.click(screen.getByRole('button', { name: /Set up authenticator app/i }));
  const code = await screen.findByLabelText(/6-digit code/i);
  fireEvent.change(code, { target: { value: '123456' } });
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: /Verify code/i })); });
  expect(verified).toHaveBeenCalledWith({ factorId: FACTOR, name: 'Phone' });
  expect(calls.some((call) => call.path.endsWith('/mfa/challenge'))).toBe(false);
  expect(currentCsrfToken()).toBe(ROTATED_CSRF);
});

it('preserves the production verification error code without refreshing or replaying', async () => {
  const calls = server({ refusal: true });
  await bffMfaTransport.enroll('Phone', 'idem-0001');
  await expect(bffMfaTransport.verify(FACTOR, '123456', 'idem-0002')).rejects.toMatchObject({
    code: 'AUTH.MFA.VERIFICATION_FAILED', responded: true,
  });
  expect(calls).toHaveLength(2);
  expect(currentCsrfToken()).toBe(CSRF);
});

it('does not continue or replay verification when the rotated status is unavailable', async () => {
  const calls = server({ statusFailure: true });
  await bffMfaTransport.enroll('Phone', 'idem-0001');
  await expect(bffMfaTransport.verify(FACTOR, '123456', 'idem-0002')).rejects.toThrow();
  expect(calls.filter((call) => call.path.endsWith('/mfa/verify'))).toHaveLength(1);
  expect(currentCsrfToken()).toBeNull();
});

it('clears the proof when activation reports revoked sessions', async () => {
  const calls = server({ revoked: true });
  await webSessionStatus();
  expect(currentWebSessionPrincipal()).not.toBeNull();
  await sharedWebSessionMfaTransport.enroll('Phone', 'idem-0001');
  await expect(sharedWebSessionMfaTransport.verify(FACTOR, '123456', 'idem-0002')).resolves.toMatchObject({
    reauthentication_required: true,
  });
  expect(currentCsrfToken()).toBeNull();
  expect(currentWebSessionPrincipal()).toBeNull();
  expect(calls).toHaveLength(3);
});
