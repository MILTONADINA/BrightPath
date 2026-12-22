/**
 * US-05.4 behaviour tests for the portal MFA surface: two factors required,
 * QR and key shown once, labelled paste-friendly challenge with errors in a
 * live region, lost-device path, replace and remove ending sessions, no SMS
 * or email option, online-only notice. Written for the integrator; not run.
 */
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { MfaTransport } from '@/hooks/useProviderMfaCeremony';
import { ProviderMfaCeremony } from './ProviderMfaCeremony';
import { MfaTransportError } from './mfa-transport';

const logout = vi.hoisted(() => vi.fn(async () => undefined));
vi.mock('@/lib/api/auth/web-session', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api/auth/web-session')>()),
  webSessionLogout: logout,
}));
// INV-SEC-275: Replace runs the web-session replacement ceremony.
const ceremonies = vi.hoisted(() => ({
  replaceMfaFactor: vi.fn(async (_ref: string, _intent: string) => ({
    ok: true as const,
    value: {
      factorRef: 'factor-9',
      otpauthUri: 'otpauth://totp/BrightPath:admin?secret=REPLACEKEYAAAA&issuer=BrightPath',
      secret: 'REPLACEKEYAAAA',
      expiresAt: '2026-12-18T10:00:00.000Z',
    },
  })),
  verifyMfaFactor: vi.fn(async (_ref: string, _code: string) => ({
    ok: true as const,
    value: { status: 'REPLACED' as const, sessionsRevoked: true },
  })),
  fenceFromDenial: vi.fn(async () => undefined),
}));
vi.mock('@/lib/web-session/bff-ceremonies-client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/web-session/bff-ceremonies-client')>()),
  replaceMfaFactor: ceremonies.replaceMfaFactor,
  verifyMfaFactor: ceremonies.verifyMfaFactor,
}));
vi.mock('@/lib/web-session/bff-session-client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/web-session/bff-session-client')>()),
  getBffSessionClient: () => ({ fenceFromDenial: ceremonies.fenceFromDenial }),
}));
vi.mock('qrcode', () => ({
  toDataURL: vi.fn(async () => 'data:image/png;base64,QUFBQQ=='),
  default: { toDataURL: vi.fn(async () => 'data:image/png;base64,QUFBQQ==') },
}));

const uri = (n: number) => `otpauth://totp/BrightPath:admin?secret=SECRETKEY${n}AAAA&issuer=BrightPath`;

function transport(overrides: Partial<MfaTransport> = {}): MfaTransport {
  let n = 0;
  return {
    enroll: vi.fn(async () => {
      n += 1;
      return { factor_id: `factor-${n}`, otpauth_uri: uri(n) };
    }),
    verify: vi.fn(async () => ({ status: 'verified', reauthentication_required: false })),
    challenge: vi.fn(async () => ({ status: 'verified', reauthentication_required: false })),
    replace: vi.fn(async () => ({ status: 'replaced', reauthentication_required: true })),
    remove: vi.fn(async () => ({ status: 'removed', reauthentication_required: true })),
    ...overrides,
  };
}

async function enrolOne(user: ReturnType<typeof userEvent.setup>, name: string, code = '123456') {
  const nameInput = screen.getByLabelText(/Authenticator name/i);
  await user.clear(nameInput);
  await user.type(nameInput, name);
  await user.click(screen.getByRole('button', { name: /Set up (the replacement )?authenticator/i }));
  await screen.findByText(/Scan this code/i);
  await user.type(screen.getByLabelText(/6-digit code/i), code);
  await user.click(screen.getByRole('button', { name: /Verify code/i }));
}

describe('BPA-AUTH-CEREMONIES D4', () => {
  beforeEach(() => {
    logout.mockClear();
  });

  it('BP-BLUEPRINT-0149-R01-AC-001: two authenticators are required and no SMS or email option is offered', async () => {
    const user = userEvent.setup();
    const onComplete = vi.fn();
    render(<ProviderMfaCeremony transport={transport()} onComplete={onComplete} />);

    expect(screen.queryAllByRole('button', { name: /sms|text message|email/i })).toHaveLength(0);
    expect(screen.queryAllByRole('radio')).toHaveLength(0);
    expect(screen.getByText('0 of 2 authenticators set up')).toBeInTheDocument();

    await enrolOne(user, 'Work phone');
    await screen.findByText('1 of 2 authenticators set up');
    expect(onComplete).not.toHaveBeenCalled();

    await enrolOne(user, 'Backup tablet');
    await screen.findByText(/Both authenticators are set up/);
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it('BP-BLUEPRINT-0151-R01-AC-001: the QR code and setup key are shown once and never again after verification', async () => {
    const user = userEvent.setup();
    render(<ProviderMfaCeremony transport={transport()} />);
    await user.type(screen.getByLabelText(/Authenticator name/i), 'Work phone');
    await user.click(screen.getByRole('button', { name: /Set up authenticator app/i }));

    expect(await screen.findByAltText(/QR code for adding BrightPath/i)).toBeInTheDocument();
    expect(screen.getByText('SECR ETKE Y1AA AA')).toBeInTheDocument();
    expect(screen.getByText(/Next: enter the 6-digit code/i)).toBeInTheDocument();

    await user.type(screen.getByLabelText(/6-digit code/i), '123456');
    await user.click(screen.getByRole('button', { name: /Verify code/i }));
    await screen.findByText('1 of 2 authenticators set up');

    expect(document.body.innerHTML).not.toContain('SECRETKEY1');
    expect(document.body.innerHTML).not.toContain('otpauth://');
    expect(window.localStorage.length + window.sessionStorage.length).toBe(0);
  });

  it('BP-IDENTITY-MFA-AC-001: a rejected code is announced in a live region and paste is allowed', async () => {
    const user = userEvent.setup();
    const t = transport({
      verify: vi.fn(async () => {
        throw new MfaTransportError('AUTH.CEREMONY.REFUSED', true);
      }),
    });
    render(<ProviderMfaCeremony transport={t} />);
    await user.type(screen.getByLabelText(/Authenticator name/i), 'Work phone');
    await user.click(screen.getByRole('button', { name: /Set up authenticator app/i }));
    const codeInput = await screen.findByLabelText(/6-digit code/i);

    fireEvent.paste(codeInput, { clipboardData: { getData: () => ' 123 456 ' } });
    expect(codeInput).toHaveValue('123456');

    await user.click(screen.getByRole('button', { name: /Verify code/i }));
    const alerts = await screen.findAllByRole('alert');
    expect(alerts.some((a) => /That code was not accepted/.test(a.textContent ?? ''))).toBe(true);
    expect(codeInput).toHaveAttribute('aria-invalid', 'true');
  });

  it('BP-BLUEPRINT-0102-R04-AC-001: a concurrent set-up and a refused weaker factor are explained without fallback', async () => {
    const user = userEvent.setup();
    const t = transport({
      enroll: vi.fn(async () => {
        throw new MfaTransportError('AUTH.CEREMONY.CONFLICT', true);
      }),
    });
    render(<ProviderMfaCeremony transport={t} />);
    await user.type(screen.getByLabelText(/Authenticator name/i), 'Work phone');
    await user.click(screen.getByRole('button', { name: /Set up authenticator app/i }));
    const alerts = await screen.findAllByRole('alert');
    expect(alerts.some((a) => /Another set-up is already in progress/.test(a.textContent ?? ''))).toBe(true);
    expect(screen.queryByText(/send (me )?a (text|code by email)/i)).toBeNull();
  });

  it('BP-BLUEPRINT-0149-R01-AC-001: the lost-device path is the second factor, then an operator-assisted reset', () => {
    render(<ProviderMfaCeremony transport={transport()} />);
    const lost = screen.getByRole('region', { name: /Lost your phone or authenticator app/i });
    expect(within(lost).getByText(/Use your second device or app/)).toBeInTheDocument();
    expect(within(lost).getByText(/verify you out of band/)).toBeInTheDocument();
  });

  it('BP-BLUEPRINT-0150-R01-AC-001: removing an authenticator asks first, then ends every session', async () => {
    const user = userEvent.setup();
    const t = transport();
    render(<ProviderMfaCeremony transport={t} onSignInAgain={vi.fn()} />);
    await enrolOne(user, 'Work phone');
    await enrolOne(user, 'Backup tablet');
    await screen.findByText(/Both authenticators are set up/);

    await user.click(screen.getByRole('button', { name: 'Remove Work phone' }));
    const dialog = await screen.findByRole('dialog', { name: /Remove this authenticator/i });
    await user.click(within(dialog).getByRole('button', { name: /Remove and sign out/i }));

    await waitFor(() => expect(t.remove).toHaveBeenCalledWith('factor-1', expect.stringMatching(/^intent:/)));
    expect(await screen.findByText(/every session has ended/i)).toBeInTheDocument();
    expect(logout).toHaveBeenCalledTimes(1);
  });

  it('BP-BLUEPRINT-0150-R01-AC-001 / INV-SEC-275: replacing runs the web-session ceremony, verifies the new factor, then ends sessions', async () => {
    const user = userEvent.setup();
    const t = transport();
    const onSignInAgain = vi.fn();
    render(<ProviderMfaCeremony transport={t} onSignInAgain={onSignInAgain} />);
    await enrolOne(user, 'Work phone');
    await enrolOne(user, 'Backup tablet');
    await screen.findByText(/Both authenticators are set up/);

    await user.click(screen.getByRole('button', { name: 'Replace Work phone' }));
    await user.click(screen.getByRole('button', { name: 'Start replacement' }));
    await waitFor(() => expect(ceremonies.replaceMfaFactor).toHaveBeenCalledWith('factor-1', expect.any(String)));
    await user.type(await screen.findByLabelText(/code/i), '654321');
    await user.click(screen.getByRole('button', { name: /Verify code/i }));

    // The replacement is verified against the factor the server enrolled; the
    // native transport's replace/remove are never called.
    await waitFor(() => expect(ceremonies.verifyMfaFactor).toHaveBeenCalledWith('factor-9', '654321'));
    expect(t.replace).not.toHaveBeenCalled();
    expect(t.remove).not.toHaveBeenCalled();
    expect(ceremonies.fenceFromDenial).toHaveBeenCalled();
    await user.click(await screen.findByRole('button', { name: /Sign in again/i }));
    expect(onSignInAgain).toHaveBeenCalled();
  });

  it('BP-IDENTITY-MFA-AC-001: the ceremony is online-only and disables input while offline', async () => {
    const online = vi.spyOn(Object.getPrototypeOf(window.navigator) as Navigator, 'onLine', 'get').mockReturnValue(false);
    render(<ProviderMfaCeremony transport={transport()} />);
    expect(screen.getByText(/You're offline. Nothing was saved/)).toBeInTheDocument();
    expect(screen.getByLabelText(/Authenticator name/i)).toBeDisabled();
    online.mockReturnValue(true);
    window.dispatchEvent(new Event('online'));
    expect(await screen.findByText(/needs an internet connection/)).toBeInTheDocument();
    online.mockRestore();
  });

  it('BP-IDENTITY-MFA-AC-001: the flow is keyboard-complete from name to verified factor', async () => {
    const user = userEvent.setup();
    render(<ProviderMfaCeremony transport={transport()} />);
    await user.click(screen.getByLabelText(/Authenticator name/i));
    await user.keyboard('Work phone{Enter}');
    const code = await screen.findByLabelText(/6-digit code/i);
    code.focus();
    await user.keyboard('123456{Enter}');
    expect(await screen.findByText('1 of 2 authenticators set up')).toBeInTheDocument();
  });
});
