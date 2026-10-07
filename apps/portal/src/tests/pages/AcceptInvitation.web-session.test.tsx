/**
 * INV-SEC-030: invitation acceptance in a web session. The server creates the
 * confirmed account for the invited mailbox and accepts the invitation in one
 * transition; only then does the browser sign in through the ordinary cookie
 * login. No browser provider session is ever created.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';

const mocks = vi.hoisted(() => ({
  navigate: vi.fn(),
  previewInvitation: vi.fn(),
  acceptInvitation: vi.fn(),
  login: vi.fn(),
  authenticatedAccept: vi.fn(),
  legacyPreview: vi.fn(),
  legacyAccept: vi.fn(),
  signUpInvitedUser: vi.fn(),
  signInInvitedUser: vi.fn(),
}));

vi.mock('react-router-dom', async () => ({
  ...(await vi.importActual<object>('react-router-dom')),
  useNavigate: () => mocks.navigate,
}));
vi.mock('@/lib/auth/web-session/mode', () => ({ isBffWebSessionMode: () => true, WEB_SESSION_API_BASE: '/api/v1' }));
vi.mock('@/lib/auth/web-session/ceremony-service', () => ({
  getCeremonyService: () => ({
    previewInvitation: mocks.previewInvitation,
    acceptInvitation: mocks.acceptInvitation,
  }),
}));
vi.mock('@/lib/auth/usernameAuth', () => ({ loginWithUsernameOrEmail: mocks.login }));
vi.mock('@/lib/api/setup', () => ({ setupService: { acceptInvitation: mocks.authenticatedAccept } }));
vi.mock('@/hooks/useSetup', () => ({
  useInvitation: (...args: unknown[]) => mocks.legacyPreview(...args),
  useAcceptInvitation: () => ({ mutateAsync: mocks.legacyAccept }),
}));
vi.mock('@/pages/acceptInvitationHelpers', async () => ({
  ...(await vi.importActual<object>('@/pages/acceptInvitationHelpers')),
  signUpInvitedUser: mocks.signUpInvitedUser,
  signInInvitedUser: mocks.signInInvitedUser,
}));
vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

import AcceptInvitation from '@/pages/AcceptInvitation';

const TOKEN = 'a1'.repeat(32);
const PASSWORD = 'Correct-Horse-Battery-9!';
const INVITATION = {
  username: 'test_org_admin',
  displayName: 'Test Organization Admin',
  email: 'org-admin@example.com',
  role: 'org_admin',
  expiresAt: '2099-01-01T00:00:00.000Z',
};

function openLink(search = '', hash = `#token=${TOKEN}`) {
  Object.assign(window.location, { pathname: '/accept-invitation', search, hash });
}

async function submit(password = PASSWORD) {
  fireEvent.change(await screen.findByLabelText(/Create Password/), { target: { value: password } });
  fireEvent.change(screen.getByLabelText(/Confirm Password/), { target: { value: password } });
  fireEvent.click(screen.getByRole('button', { name: /Accept Invitation|Sign In & Accept/ }));
}

describe('AcceptInvitation in a web session', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    openLink();
    mocks.legacyPreview.mockReturnValue({ data: undefined, isLoading: false, error: null });
    mocks.previewInvitation.mockResolvedValue({ ok: true, value: INVITATION });
    mocks.acceptInvitation.mockResolvedValue({ ok: true, value: true });
    mocks.login.mockResolvedValue({ success: true });
    mocks.authenticatedAccept.mockResolvedValue(undefined);
  });
  afterEach(() => vi.useRealTimers());

  it('previews through the ceremony with the fragment token and never starts the legacy lookup', async () => {
    render(<AcceptInvitation />);
    expect(await screen.findByText('Complete Your Account Setup')).toBeInTheDocument();
    expect(mocks.previewInvitation).toHaveBeenCalledWith(TOKEN);
    expect(screen.getByText('org-admin@example.com')).toBeInTheDocument();
    // The legacy lookup is held idle (no token), so no token ever reaches a URL path.
    expect(mocks.legacyPreview.mock.calls.every(([token]) => token === null)).toBe(true);
  });

  it('still honours a legacy ?token= link', async () => {
    openLink(`?token=${TOKEN}`, '');
    render(<AcceptInvitation />);
    await screen.findByText('Complete Your Account Setup');
    expect(mocks.previewInvitation).toHaveBeenCalledWith(TOKEN);
  });

  it('accepts on the server, signs in with the same password, then goes to the role home', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    render(<AcceptInvitation />);
    await submit();
    await waitFor(() => expect(mocks.acceptInvitation).toHaveBeenCalledWith(TOKEN, PASSWORD));
    await waitFor(() => expect(mocks.login).toHaveBeenCalledWith('org-admin@example.com', PASSWORD));
    // The provider session helpers of legacy mode are never used.
    expect(mocks.signUpInvitedUser).not.toHaveBeenCalled();
    expect(mocks.signInInvitedUser).not.toHaveBeenCalled();
    expect(mocks.legacyAccept).not.toHaveBeenCalled();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1100);
    });
    expect(mocks.navigate).toHaveBeenCalledTimes(1);
    expect(mocks.navigate.mock.calls[0][0]).not.toBe('/auth');
  });

  it('sends the person to sign in when the account is ready but the follow-up sign-in failed', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    mocks.login.mockResolvedValueOnce({ success: false, error: 'Invalid credentials' });
    render(<AcceptInvitation />);
    await submit();
    await waitFor(() => expect(mocks.login).toHaveBeenCalled());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1100);
    });
    expect(mocks.navigate).toHaveBeenCalledWith('/auth');
  });

  it('switches to signing in to the existing account, then accepts through the authenticated route', async () => {
    mocks.acceptInvitation.mockResolvedValueOnce({ ok: false, failure: { kind: 'account-exists' } });
    vi.useFakeTimers({ shouldAdvanceTime: true });
    render(<AcceptInvitation />);
    await submit();
    expect(await screen.findByText(/An account already exists for this email/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sign In & Accept Invitation' })).toBeInTheDocument();
    expect(mocks.login).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Sign In & Accept Invitation' }));
    await waitFor(() => expect(mocks.authenticatedAccept).toHaveBeenCalledWith(TOKEN));
    expect(mocks.login).toHaveBeenCalledWith('org-admin@example.com', PASSWORD);
    // The ceremony itself is not asked to create a second account.
    expect(mocks.acceptInvitation).toHaveBeenCalledTimes(1);
  });

  it('does not accept after a failed sign-in to the existing account', async () => {
    mocks.acceptInvitation.mockResolvedValueOnce({ ok: false, failure: { kind: 'account-exists' } });
    mocks.login.mockResolvedValueOnce({ success: false, error: 'Invalid login credentials' });
    render(<AcceptInvitation />);
    await submit();
    await screen.findByRole('button', { name: 'Sign In & Accept Invitation' });
    fireEvent.click(screen.getByRole('button', { name: 'Sign In & Accept Invitation' }));
    expect(await screen.findByText('Invalid login credentials')).toBeInTheDocument();
    expect(mocks.authenticatedAccept).not.toHaveBeenCalled();
  });

  it('drops the token and shows the dead-link state when the server calls the link spent', async () => {
    mocks.acceptInvitation.mockResolvedValueOnce({ ok: false, failure: { kind: 'link-invalid' } });
    render(<AcceptInvitation />);
    await submit();
    expect(await screen.findByText('Invalid invitation link')).toBeInTheDocument();
    expect(mocks.login).not.toHaveBeenCalled();
  });

  it('does not leave the form stuck when something unexpected throws', async () => {
    mocks.acceptInvitation.mockRejectedValueOnce(new Error('boom'));
    render(<AcceptInvitation />);
    await submit();
    expect(await screen.findByText('Something went wrong. Please try again.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Accept Invitation & Create Account' })).not.toBeDisabled();
  });

  it('shows the server wording for an invitation that cannot be redeemed online', async () => {
    mocks.acceptInvitation.mockResolvedValueOnce({
      ok: false,
      failure: { kind: 'invitation-unavailable', message: 'Ask your administrator for a new invitation.' },
    });
    render(<AcceptInvitation />);
    await submit();
    expect(await screen.findByText('Ask your administrator for a new invitation.')).toBeInTheDocument();
    expect(mocks.login).not.toHaveBeenCalled();
  });

  it.each([
    ['link-invalid', /invalid, has already been used or has expired/],
    ['unavailable', /temporarily unavailable/],
  ] as const)('explains a failed preview (%s) without echoing the token', async (kind, copy) => {
    mocks.previewInvitation.mockResolvedValueOnce({ ok: false, failure: { kind } });
    render(<AcceptInvitation />);
    expect(await screen.findByText(copy)).toBeInTheDocument();
    expect(document.body.textContent).not.toContain(TOKEN);
  });

  it('shows the invalid-link state for an address with no token, and asks the server nothing', () => {
    openLink('', '');
    render(<AcceptInvitation />);
    expect(screen.getByText('Invalid invitation link')).toBeInTheDocument();
    expect(mocks.previewInvitation).not.toHaveBeenCalled();
  });
});
