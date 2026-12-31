import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { UX_FORM_COPY, UX_NEXT_ACTION_COPY } from '@/components/ux/ux-form-errors';

type LoginResult = { success: boolean; error?: unknown };
type MfaStepProps = { onElevated: () => void; onCancel: () => void };
type ResetFormProps = { resetEmail: string; onBack: () => void };

const st = vi.hoisted(() => ({
  login: vi.fn<(email: string, password: string) => Promise<LoginResult>>(),
  toast: vi.fn(),
  navigate: vi.fn(),
  showRedirectMessage: false,
  holds: [] as boolean[],
  refreshUserData: vi.fn<() => Promise<void>>(),
  principal: null as { mfaRequired: boolean } | null,
  logout: vi.fn<() => Promise<void>>(),
  ceremony: vi.fn<(mode: string, stepOpen: boolean) => void>(),
  clearMfa: vi.fn(),
}));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return { ...actual, useNavigate: () => st.navigate };
});
vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: st.toast }) }));
vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));
vi.mock('@/hooks/useAuthRedirect', () => ({
  useAuthRedirect: (hold: boolean) => {
    st.holds.push(hold);
    return { user: null, isLoading: false, showRedirectMessage: st.showRedirectMessage, refreshUserData: st.refreshUserData };
  },
}));
vi.mock('@/lib/auth/usernameAuth', () => ({
  loginWithUsernameOrEmail: (email: string, password: string) => st.login(email, password),
}));
vi.mock('@/lib/api/auth/web-session', () => ({
  currentWebSessionPrincipal: () => st.principal,
  webSessionLogout: () => st.logout(),
}));
vi.mock('@/pages/auth/mfa-ceremony-redirect.helper', () => ({
  useMfaCeremonyRedirect: (mode: string, stepOpen: boolean) => st.ceremony(mode, stepOpen),
  clearMfaRequired: () => st.clearMfa(),
}));
vi.mock('@/components/auth-ceremonies/mfa/SignInMfaStep', () => ({
  SignInMfaStep: ({ onElevated, onCancel }: MfaStepProps) => (
    <div>
      <p>Second sign-in step</p>
      <button onClick={onElevated}>Elevate</button>
      <button onClick={onCancel}>Cancel step</button>
    </div>
  ),
}));
vi.mock('@/pages/PasswordResetForm', () => ({
  PasswordResetForm: ({ resetEmail, onBack }: ResetFormProps) => (
    <div>
      <h2>Reset your password</h2>
      <span>reset email: {resetEmail || 'empty'}</span>
      <button onClick={onBack}>Back to sign in</button>
    </div>
  ),
  RedirectMessage: () => <p>Redirecting to your dashboard</p>,
}));

import Auth from '@/pages/Auth';

const renderAuth = () => render(<MemoryRouter><Auth /></MemoryRouter>);

function fillAndSubmit(email: string, password: string) {
  fireEvent.change(screen.getByLabelText(/^Email/), { target: { value: email } });
  fireEvent.change(screen.getByLabelText(/^Password/), { target: { value: password } });
  fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
}

beforeEach(() => {
  st.login.mockReset();
  st.toast.mockReset();
  st.navigate.mockReset();
  st.showRedirectMessage = false;
  st.holds = [];
  st.refreshUserData.mockReset();
  st.principal = null;
  st.logout.mockReset();
  st.logout.mockResolvedValue(undefined);
  st.ceremony.mockReset();
  st.clearMfa.mockReset();
});

describe('Auth sign-in page', () => {
  it('shows the sign-in form with email, password, invitation entry and no error alert', () => {
    renderAuth();
    expect(screen.getByLabelText(/^Email/)).toHaveAttribute('type', 'email');
    expect(screen.getByLabelText(/^Password/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Have an invitation? Activate your account' })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(st.holds[0]).toBe(false);
    expect(st.ceremony).toHaveBeenCalledWith('bff', false);
  });

  it('submits the exact entered credentials and welcomes the user on success', async () => {
    st.login.mockResolvedValue({ success: true });
    renderAuth();
    fillAndSubmit('ama@school.edu', 's3cret-pass');
    expect(st.login).toHaveBeenCalledWith('ama@school.edu', 's3cret-pass');
    await waitFor(() =>
      expect(st.toast).toHaveBeenCalledWith({ title: 'Welcome back!', description: 'Logged in successfully' }),
    );
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('disables the submit button while sign-in is in flight and tells the ceremony hook the login is open', async () => {
    let resolve: (r: LoginResult) => void = () => undefined;
    st.login.mockReturnValue(new Promise<LoginResult>((r) => { resolve = r; }));
    renderAuth();
    fillAndSubmit('ama@school.edu', 'pw');
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeDisabled();
    expect(st.ceremony).toHaveBeenLastCalledWith('bff', true);
    resolve({ success: true });
    await waitFor(() => expect(screen.getByRole('button', { name: 'Sign in' })).toBeEnabled());
  });

  it('a rejected sign-in shows the single identity-opaque refusal, focused, and keeps the entered email', async () => {
    st.login.mockResolvedValue({ success: false, error: new Error('User not found') });
    renderAuth();
    fillAndSubmit('ghost@school.edu', 'pw');
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(UX_FORM_COPY.preAuthFailure);
    expect(alert).not.toHaveTextContent('User not found');
    expect(alert).toHaveFocus();
    expect(screen.getByLabelText(/^Email/)).toHaveValue('ghost@school.edu');
  });

  it('a WebSessionError shows its BFF-authored message inline and as a destructive toast', async () => {
    const err = new Error('Sign-in is temporarily unavailable.');
    err.name = 'WebSessionError';
    st.login.mockRejectedValue(err);
    renderAuth();
    fillAndSubmit('ama@school.edu', 'pw');
    expect(await screen.findByRole('alert')).toHaveTextContent('Sign-in is temporarily unavailable.');
    await waitFor(() =>
      expect(st.toast).toHaveBeenCalledWith({ title: 'Error', description: 'Sign-in is temporarily unavailable.', variant: 'destructive' }),
    );
  });

  it('an ambiguous transport failure asks the user to wait and retry', async () => {
    st.login.mockRejectedValue({ request: {}, code: 'ECONNABORTED' });
    renderAuth();
    fillAndSubmit('ama@school.edu', 'pw');
    expect(await screen.findByRole('alert')).toHaveTextContent(UX_NEXT_ACTION_COPY.WAIT_AND_RETRY);
  });

  it('opens the two-step challenge when the server requires MFA after login, holding the redirect', async () => {
    st.login.mockImplementation(() => {
      st.principal = { mfaRequired: true };
      return Promise.resolve({ success: true });
    });
    renderAuth();
    fillAndSubmit('ama@school.edu', 'pw');
    expect(await screen.findByText('Second sign-in step')).toBeInTheDocument();
    expect(st.holds[st.holds.length - 1]).toBe(true);
    expect(st.toast).not.toHaveBeenCalled();
  });

  it('cancelling the challenge logs out and returns to the sign-in form', async () => {
    st.principal = { mfaRequired: true };
    renderAuth();
    st.principal = null;
    fireEvent.click(screen.getByRole('button', { name: 'Cancel step' }));
    expect(st.logout).toHaveBeenCalledTimes(1);
    expect(await screen.findByRole('button', { name: 'Sign in' })).toBeInTheDocument();
  });

  it('after elevation, clears the MFA flag only once the user data reloaded', async () => {
    st.principal = { mfaRequired: true };
    st.refreshUserData.mockResolvedValue(undefined);
    renderAuth();
    fireEvent.click(screen.getByRole('button', { name: 'Elevate' }));
    await waitFor(() => expect(st.clearMfa).toHaveBeenCalledTimes(1));
    expect(st.refreshUserData).toHaveBeenCalledTimes(1);
    expect(await screen.findByRole('button', { name: 'Sign in' })).toBeInTheDocument();
  });

  it('"Forgot password?" switches to the reset form and Back returns to sign-in', () => {
    renderAuth();
    fireEvent.click(screen.getByRole('button', { name: 'Forgot password?' }));
    expect(screen.getByRole('heading', { name: 'Reset your password' })).toBeInTheDocument();
    expect(screen.getByText('reset email: empty')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Back to sign in' }));
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeInTheDocument();
  });

  it('shows the redirect message instead of the form for an already signed-in user', () => {
    st.showRedirectMessage = true;
    renderAuth();
    expect(screen.getByText('Redirecting to your dashboard')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Sign in' })).toBeNull();
  });

  it('offers practice sign-up for a new school in a non-release build (P8-59)', () => {
    renderAuth();
    fireEvent.click(screen.getByRole('button', { name: 'Practice sign-up for a new school' }));
    expect(st.navigate).toHaveBeenCalledWith('/practice/signup');
  });

  it('the invitation button navigates to /accept-invitation', () => {
    renderAuth();
    fireEvent.click(screen.getByRole('button', { name: 'Have an invitation? Activate your account' }));
    expect(st.navigate).toHaveBeenCalledWith('/accept-invitation');
  });
});
