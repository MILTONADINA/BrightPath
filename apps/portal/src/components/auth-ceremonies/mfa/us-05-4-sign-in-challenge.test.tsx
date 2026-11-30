/**
 * US-05.4 behaviour tests for the portal sign-in challenge step
 * (SignInMfaStep) and the web-session assurance projection: after a BFF login
 * that reports mfaRequired, the step lists factors, challenges one, and only a
 * server-confirmed aal2 status ends it. Paste allowed, errors in a live
 * region, single-flight submit, no SMS/email option, lost-device path.
 * Written for the integrator; not run in this delivery.
 */
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  __resetWebSessionForTests,
  webSessionLogin,
  webSessionMfa,
  type MfaFactorSummary,
  type WebSessionPrincipal,
} from '@/lib/api/auth/web-session';
import { SignInMfaStep } from './SignInMfaStep';
import { SIGN_IN_MFA_COPY } from './SignInMfaStep.helpers';
import { MFA_MESSAGES } from './mfa-messages';
import { MfaTransportError } from './mfa-transport';
import { answerBodyOf, isStatusUrl, statusBodyOf, subjectRefOf } from '@/lib/web-session/bff-preprincipal-wire.fixture';

vi.mock('qrcode', () => ({
  toDataURL: vi.fn(async () => 'data:image/png;base64,QUFBQQ=='),
  default: { toDataURL: vi.fn(async () => 'data:image/png;base64,QUFBQQ==') },
}));

const principal = (over: Partial<WebSessionPrincipal> = {}): WebSessionPrincipal => ({
  userId: 'u-1',
  tenantId: 't-1',
  role: 'school_admin',
  mustChangePassword: false,
  assurance: 'aal2',
  mfaRequired: false,
  subjectReference: subjectRefOf('u-1'),
  ...over,
});

const TWO: MfaFactorSummary[] = [
  { factor_id: 'f-work', friendly_name: 'Work phone', verified: true },
  { factor_id: 'f-home', friendly_name: null, verified: true },
  { factor_id: 'f-pending', friendly_name: 'Pending', verified: false },
];

function setup(opts: {
  factors?: MfaFactorSummary[];
  challenge?: (factorId: string, code: string, intentId: string) => Promise<{ status: string }>;
  status?: () => Promise<WebSessionPrincipal | null>;
} = {}) {
  const challenge = vi.fn(opts.challenge ?? (async () => ({ status: 'verified' })));
  const refreshStatus = vi.fn(opts.status ?? (async () => principal()));
  const onElevated = vi.fn();
  const onCancel = vi.fn();
  render(
    <SignInMfaStep
      onElevated={onElevated}
      onCancel={onCancel}
      transport={{ challenge }}
      listFactors={async () => opts.factors ?? TWO}
      refreshStatus={refreshStatus}
    />,
  );
  return { challenge, refreshStatus, onElevated, onCancel };
}

const codeInput = () => screen.findByLabelText(new RegExp(MFA_MESSAGES.codeLabel, 'i'));
const verifyButton = () => screen.getByRole('button', { name: new RegExp(MFA_MESSAGES.verify, 'i') });

describe('BPA-AUTH-CEREMONIES US-05.4 sign-in challenge step', () => {
  it('challenges the chosen verified factor and ends only on a server-confirmed aal2', async () => {
    const user = userEvent.setup();
    const t = setup();
    expect(await screen.findByRole('radio', { name: 'Work phone' })).toBeChecked();
    expect(screen.queryByRole('radio', { name: 'Pending' })).toBeNull();
    await user.click(screen.getByRole('radio', { name: SIGN_IN_MFA_COPY.unnamed(2) }));
    await user.type(await codeInput(), '123456');
    await user.click(verifyButton());
    await waitFor(() => expect(t.onElevated).toHaveBeenCalledTimes(1));
    expect(t.challenge).toHaveBeenCalledWith('f-home', '123456', expect.stringMatching(/^intent:/));
    expect(t.refreshStatus).toHaveBeenCalledTimes(1);
  });

  it('does not end the step when the server still reports aal1 or mfaRequired', async () => {
    const user = userEvent.setup();
    const t = setup({ status: async () => principal({ assurance: 'aal1', mfaRequired: true }) });
    await user.type(await codeInput(), '123456');
    await user.click(verifyButton());
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent(MFA_MESSAGES.errors['not-confirmed']));
    expect(t.onElevated).not.toHaveBeenCalled();
  });

  it('accepts a pasted code with spaces', async () => {
    setup();
    const input = await codeInput();
    fireEvent.paste(input, { clipboardData: { getData: () => ' 123 456 ' } });
    expect(input).toHaveValue('123456');
  });

  it('announces a refused (or replayed) code in the live region', async () => {
    const user = userEvent.setup();
    const t = setup({ challenge: async () => { throw new MfaTransportError('AUTH.CEREMONY.REFUSED', true); } });
    await user.type(await codeInput(), '000000');
    await user.click(verifyButton());
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveAttribute('aria-live', 'assertive');
    await waitFor(() => expect(alert).toHaveTextContent(MFA_MESSAGES.errors['code-rejected']));
    expect(t.onElevated).not.toHaveBeenCalled();
  });

  it('a stale session asks the user to sign in again', async () => {
    const user = userEvent.setup();
    setup({ challenge: async () => { throw new MfaTransportError('AUTH.SESSION.EXPIRED', true); } });
    await user.type(await codeInput(), '123456');
    await user.click(verifyButton());
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent(MFA_MESSAGES.errors['step-up']));
  });

  it('submits once while a challenge is in flight (single-flight)', async () => {
    let release: (v: { status: string }) => void = () => undefined;
    const t = setup({ challenge: () => new Promise((r) => { release = r; }) });
    const input = await codeInput();
    fireEvent.change(input, { target: { value: '123456' } });
    const form = input.closest('form') as HTMLFormElement;
    fireEvent.submit(form);
    fireEvent.submit(form);
    fireEvent.submit(form);
    expect(t.challenge).toHaveBeenCalledTimes(1);
    await act(async () => release({ status: 'verified' }));
    await waitFor(() => expect(t.onElevated).toHaveBeenCalledTimes(1));
  });

  it('retries an unconfirmed attempt with the same intent id', async () => {
    const user = userEvent.setup();
    let calls = 0;
    const t = setup({
      challenge: async () => {
        calls += 1;
        if (calls === 1) throw new MfaTransportError(null, false);
        return { status: 'verified' };
      },
    });
    await user.type(await codeInput(), '123456');
    await user.click(verifyButton());
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent(MFA_MESSAGES.errors['not-confirmed']));
    await user.click(verifyButton());
    await waitFor(() => expect(t.onElevated).toHaveBeenCalled());
    expect(t.challenge.mock.calls[0][2]).toBe(t.challenge.mock.calls[1][2]);
  });

  it('offers no SMS or email option and shows the lost-device path', async () => {
    setup();
    await codeInput();
    const controls = [...screen.queryAllByRole('button'), ...screen.queryAllByRole('radio'), ...screen.queryAllByRole('link')];
    for (const c of controls) expect(c.textContent ?? c.getAttribute('aria-label') ?? '').not.toMatch(/sms|text message|email/i);
    expect(screen.getByText(MFA_MESSAGES.lostTitle)).toBeInTheDocument();
    for (const step of MFA_MESSAGES.lostSteps) expect(screen.getByText(step)).toBeInTheDocument();
    expect(screen.getByText(MFA_MESSAGES.noWeakerFactor)).toBeInTheDocument();
  });

  it('a principal with no verified factor is sent to set two up first', async () => {
    setup({ factors: [] });
    expect(await screen.findByText(SIGN_IN_MFA_COPY.noFactor)).toBeInTheDocument();
    expect(screen.queryByLabelText(new RegExp(MFA_MESSAGES.codeLabel, 'i'))).toBeNull();
  });

  it('cancel leaves the step', async () => {
    const user = userEvent.setup();
    const t = setup();
    await codeInput();
    await user.click(screen.getByRole('button', { name: SIGN_IN_MFA_COPY.cancel }));
    expect(t.onCancel).toHaveBeenCalledTimes(1);
  });
});

describe('BPA-AUTH-CEREMONIES US-05.4 web-session assurance projection', () => {
  // The BFF answers in the canonical NestJS envelope; a bare body is refused.
  const json = (data: unknown, status = 200) =>
    new Response(JSON.stringify({ success: true, data }), { status, headers: { 'Content-Type': 'application/json' } });

  /** A fetch double whose recorded calls are typed (url, init): no cast is needed to read them. */
  const typedFetch = (answer: (url: string) => Response) =>
    vi.fn(async (url: string, _init: RequestInit) => answer(url));

  beforeEach(() => __resetWebSessionForTests());
  afterEach(() => vi.unstubAllGlobals());

  const ADMIN = { userId: '20000000-0000-4000-8000-00000000000a', tenantId: '20000000-0000-4000-8000-00000000000b', role: 'school_admin', mustChangePassword: false };
  /** ADR-007 §7: sign-in answers the reference and the CSRF value only; the status read answers the principal. */
  const wire = (status: Record<string, unknown>, answer: Record<string, unknown> = answerBodyOf(ADMIN, 'c'.repeat(43))) =>
    typedFetch((url) => json(isStatusUrl(url) ? statusBodyOf({ ...ADMIN, ...status }, 'c'.repeat(43)) : answer));

  it('login projects only server assurance and mfaRequired, read from the status read (ADR-007 §7)', async () => {
    // The real BFF login path (core-session-wire -> createBffWebSessionClient)
    // unwraps the NestJS {success, data} envelope. The sign-in answer carries
    // no flag at all; the MFA prompt is driven by the stage-two status read
    // that follows it. No provider credential (INV-SEC-074 / FR-007).
    const fetchMock = wire({ assurance: 'aal1', mfaRequired: true });
    vi.stubGlobal('fetch', fetchMock);
    const p = await webSessionLogin('a@school.test', 'pw');
    expect(p).toEqual({ ...ADMIN, assurance: 'aal1', mfaRequired: true, subjectReference: subjectRefOf(ADMIN.userId) });
    const calls = fetchMock.mock.calls;
    expect(calls.map(([u]) => u)).toEqual(['/api/v1/auth/web-session/login', '/api/v1/auth/web-session/status']);
    const [url, init] = calls[0];
    expect(url).toBe('/api/v1/auth/web-session/login');
    expect(init.method).toBe('POST');
    expect(init.credentials).toBe('include');
    expect(new Headers(init.headers).has('Authorization')).toBe(false);
  });

  it('the must-change-password prompt is driven by the status read, never by the sign-in answer', async () => {
    vi.stubGlobal('fetch', wire({ mustChangePassword: true }));
    const p = await webSessionLogin('a@school.test', 'pw');
    expect(p.mustChangePassword).toBe(true);
    // A flag smuggled into the sign-in answer is not read: only status decides.
    vi.stubGlobal('fetch', wire({}, { ...answerBodyOf(ADMIN, 'c'.repeat(43)), mustChangePassword: true, mfaRequired: true }));
    __resetWebSessionForTests();
    const q = await webSessionLogin('a@school.test', 'pw');
    expect(q.mustChangePassword).toBe(false);
    expect(q.mfaRequired).toBe(false);
  });

  it('a login body carrying a provider credential is refused, never projected', async () => {
    vi.stubGlobal('fetch', wire({}, { ...answerBodyOf(ADMIN, 'c'.repeat(43)), refresh_token: 'leak' }));
    await expect(webSessionLogin('a@school.test', 'pw')).rejects.toMatchObject({ failure: 'refused' });
  });

  it('anything but an exact aal2 is aal1', async () => {
    vi.stubGlobal('fetch', wire({ tenantId: null, role: 'r', assurance: 'AAL2', mfaRequired: 'yes' }));
    const p = await webSessionLogin('a@school.test', 'pw');
    expect(p.assurance).toBe('aal1');
    expect(p.mfaRequired).toBe(false);
  });

  it('factors() is a cookie GET without Authorization and keeps only the active factor reference', async () => {
    const ref = '0b8f6a52-3c1e-4c5a-9d55-8f0f2b1c7a10';
    const fetchMock = typedFetch(() => json([
      { factor_ref: ref, friendly_name: 'Work', secret: 'S3CRET', otpauth_uri: 'otpauth://x' },
    ]));
    vi.stubGlobal('fetch', fetchMock);
    const list = await webSessionMfa.factors();
    expect(list).toEqual([{ factor_id: ref, friendly_name: null, verified: true }]);
    const [url, init] = fetchMock.mock.calls[0];
    // INV-SEC-075: the cookie-session route, never the native bearer ceremony.
    expect(url).toBe('/api/v1/auth/web-session/mfa/factors');
    expect(init.method).toBe('GET');
    expect(init.credentials).toBe('include');
    expect(new Headers(init.headers).has('Authorization')).toBe(false);
  });
});
