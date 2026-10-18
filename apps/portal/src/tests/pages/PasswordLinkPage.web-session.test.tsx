/**
 * INV-SEC-030: the screens an emailed recovery or account-setup link opens in a
 * web session. The ceremony service is a fake: this proves what the screen
 * reads from the URL, what it sends, and what it shows for every outcome.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';

const mocks = vi.hoisted(() => ({
  navigate: vi.fn(),
  toast: vi.fn(),
  completeRecovery: vi.fn(),
  completeSetup: vi.fn(),
}));

vi.mock('react-router-dom', () => ({ useNavigate: () => mocks.navigate }));
vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: mocks.toast }) }));
vi.mock('@/lib/auth/web-session/mode', () => ({
  isBffWebSessionMode: () => true,
  WEB_SESSION_API_BASE: '/api/v1',
}));
vi.mock('@/lib/auth/web-session/ceremony-service', () => ({
  getCeremonyService: () => ({
    completeRecovery: mocks.completeRecovery,
    completeSetup: mocks.completeSetup,
  }),
}));
vi.mock('@/lib/auth/supabase-client', () => ({
  supabase: { auth: { onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe: vi.fn() } } })) } },
}));

import ResetPassword from '@/pages/ResetPassword';
import SetPassword from '@/pages/SetPassword';
import { PasswordLinkPage } from '@/pages/PasswordLinkPage';

const TOKEN = `key1.${'A'.repeat(43)}`;
const PASSWORD = 'Correct-Horse-Battery-9!';

function openLink(pathname: string, hash = `#token=${TOKEN}`) {
  Object.assign(window.location, { pathname, search: '', hash });
}

function fillAndSubmit(password: string, confirm = password) {
  fireEvent.change(screen.getByPlaceholderText('Enter a new password'), { target: { value: password } });
  fireEvent.change(screen.getByPlaceholderText('Re-enter the new password'), { target: { value: confirm } });
  fireEvent.click(screen.getByRole('button', { name: /^(Reset|Set) password$/ }));
}

describe('PasswordLinkPage in a web session', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.completeRecovery.mockResolvedValue({ ok: true, value: true });
    mocks.completeSetup.mockResolvedValue({ ok: true, value: true });
    openLink('/reset-password');
  });

  it('reads the token from the fragment, removes it from the address bar and shows the form', () => {
    const replace = vi.spyOn(window.history, 'replaceState');
    render(<ResetPassword />);
    expect(screen.getByText('Reset your password')).toBeInTheDocument();
    expect(replace).toHaveBeenCalledTimes(1);
    expect(replace.mock.calls[0][2]).toBe('/reset-password');
    replace.mockRestore();
  });

  it('shows the dead-link state, and sends nothing, when the address carries no token', () => {
    openLink('/reset-password', '');
    render(<ResetPassword />);
    expect(screen.getByTestId('password-link-problem')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent(/invalid or has expired/i);
    expect(screen.queryByPlaceholderText('Enter a new password')).not.toBeInTheDocument();
    expect(mocks.completeRecovery).not.toHaveBeenCalled();
  });

  it('refuses a malformed token locally', () => {
    openLink('/reset-password', '#token=not-a-token');
    render(<ResetPassword />);
    expect(screen.getByTestId('password-link-problem')).toBeInTheDocument();
  });

  it('redeems a recovery link once with the fragment token and the chosen password', async () => {
    render(<ResetPassword />);
    fillAndSubmit(PASSWORD);
    await waitFor(() => expect(mocks.navigate).toHaveBeenCalledWith('/auth', { replace: true }));
    expect(mocks.completeRecovery).toHaveBeenCalledTimes(1);
    expect(mocks.completeRecovery).toHaveBeenCalledWith(TOKEN, PASSWORD);
    expect(mocks.completeSetup).not.toHaveBeenCalled();
    expect(mocks.toast).toHaveBeenCalledWith(expect.objectContaining({ title: 'Password updated' }));
  });

  it('redeems an account-setup link through the setup transition, in either portal mode', async () => {
    openLink('/set-password');
    render(<SetPassword />);
    expect(screen.getByText('Set your password')).toBeInTheDocument();
    fillAndSubmit(PASSWORD);
    await waitFor(() => expect(mocks.completeSetup).toHaveBeenCalledWith(TOKEN, PASSWORD));
    expect(mocks.completeRecovery).not.toHaveBeenCalled();
    expect(mocks.navigate).toHaveBeenCalledWith('/auth', { replace: true });
  });

  it('does not spend the link on a mismatch or a weak password', () => {
    render(<PasswordLinkPage kind="recovery" />);
    fillAndSubmit(PASSWORD, `${PASSWORD}x`);
    expect(screen.getByRole('alert')).toHaveTextContent('The two passwords do not match.');
    fillAndSubmit('short1!');
    expect(screen.getByRole('alert')).toHaveTextContent(/at least 12 characters/);
    expect(mocks.completeRecovery).not.toHaveBeenCalled();
  });

  it('keeps the form and the link after the server refused the password, and lists its rules', async () => {
    mocks.completeRecovery.mockResolvedValueOnce({
      ok: false,
      failure: { kind: 'password-policy', hints: ['Password must not be a common password'] },
    });
    render(<PasswordLinkPage kind="recovery" />);
    fillAndSubmit(PASSWORD);
    expect(await screen.findByText('Your password does not meet the requirements.')).toBeInTheDocument();
    expect(screen.getByText('Password must not be a common password')).toBeInTheDocument();
    expect(mocks.navigate).not.toHaveBeenCalled();
    // The same token is still in hand for a second attempt.
    fillAndSubmit(`${PASSWORD}2`);
    await waitFor(() => expect(mocks.completeRecovery).toHaveBeenCalledTimes(2));
    expect(mocks.completeRecovery).toHaveBeenLastCalledWith(TOKEN, `${PASSWORD}2`);
  });

  it.each(['link-invalid', 'indeterminate'] as const)(
    'ends the ceremony for good when the outcome is %s: the form is gone and the token is dropped',
    async (kind) => {
      mocks.completeRecovery.mockResolvedValueOnce({ ok: false, failure: { kind } });
      render(<PasswordLinkPage kind="recovery" />);
      fillAndSubmit(PASSWORD);
      expect(await screen.findByTestId('password-link-problem')).toBeInTheDocument();
      expect(screen.queryByPlaceholderText('Enter a new password')).not.toBeInTheDocument();
      expect(mocks.completeRecovery).toHaveBeenCalledTimes(1);
      fireEvent.click(screen.getByRole('button', { name: 'Back to sign in' }));
      expect(mocks.navigate).toHaveBeenCalledWith('/auth', { replace: true });
    },
  );

  it.each([
    ['throttled', /too many attempts/i],
    ['unavailable', /temporarily unavailable/i],
    ['refused', /refused/i],
  ] as const)('keeps the form for a %s outcome', async (kind, copy) => {
    mocks.completeRecovery.mockResolvedValueOnce({ ok: false, failure: { kind } });
    render(<PasswordLinkPage kind="recovery" />);
    fillAndSubmit(PASSWORD);
    expect(await screen.findByRole('alert')).toHaveTextContent(copy);
    expect(screen.getByPlaceholderText('Enter a new password')).toBeInTheDocument();
  });

  it('recovers from an unexpected throw instead of staying busy', async () => {
    mocks.completeRecovery.mockRejectedValueOnce(new Error('boom'));
    render(<PasswordLinkPage kind="recovery" />);
    fillAndSubmit(PASSWORD);
    expect(await screen.findByRole('alert')).toHaveTextContent(/temporarily unavailable/i);
    expect(screen.getByRole('button', { name: /Reset password/ })).not.toBeDisabled();
  });

  it('disables the submit button while the request is in flight', async () => {
    let finish!: (value: unknown) => void;
    mocks.completeRecovery.mockReturnValueOnce(new Promise((resolve) => (finish = resolve)));
    render(<PasswordLinkPage kind="recovery" />);
    fillAndSubmit(PASSWORD);
    await waitFor(() => expect(screen.getByRole('button', { name: /Reset password/ })).toBeDisabled());
    await act(async () => finish({ ok: true, value: true }));
  });

  it('never persists the token or the password in script-readable storage', async () => {
    render(<PasswordLinkPage kind="recovery" />);
    fillAndSubmit(PASSWORD);
    await waitFor(() => expect(mocks.navigate).toHaveBeenCalled());
    const readable = JSON.stringify([Object.entries(localStorage), Object.entries(sessionStorage), document.cookie]);
    expect(readable).not.toContain(TOKEN);
    expect(readable).not.toContain(PASSWORD);
  });
});
