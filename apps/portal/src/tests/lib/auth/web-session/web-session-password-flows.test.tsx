/**
 * INV-SEC-030: the portal entry points that must switch to the ceremonies in a
 * web session and stay exactly as they were otherwise: password recovery
 * request, step-up re-authentication, the voluntary password change and the
 * forced change. No browser provider call is made in a web session.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

const mocks = vi.hoisted(() => ({
  webSession: true,
  requestRecovery: vi.fn(),
  reauthenticate: vi.fn(),
  changePassword: vi.fn(),
  signInWithPassword: vi.fn(),
  updateUser: vi.fn(),
  resetPasswordForEmail: vi.fn(),
  getUser: vi.fn(),
  updateLastReauth: vi.fn(),
  markPasswordChanged: vi.fn(),
  toast: vi.fn(),
}));

vi.mock('@/lib/auth/web-session/mode', () => ({
  isBffWebSessionMode: () => mocks.webSession,
  WEB_SESSION_API_BASE: '/api/v1',
}));
vi.mock('@/lib/auth/web-session/ceremony-service', () => ({
  getCeremonyService: () => ({
    requestRecovery: mocks.requestRecovery,
    reauthenticate: mocks.reauthenticate,
    changePassword: mocks.changePassword,
  }),
}));
vi.mock('@/lib/auth/supabase-client', () => ({
  supabase: {
    auth: {
      signInWithPassword: mocks.signInWithPassword,
      updateUser: mocks.updateUser,
      resetPasswordForEmail: mocks.resetPasswordForEmail,
      getUser: mocks.getUser,
    },
  },
}));
vi.mock('@/lib/auth/usernameAuth', () => ({
  updateLastReauth: mocks.updateLastReauth,
  isReauthRequired: vi.fn(),
}));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { post: vi.fn() } }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { post: vi.fn() } }));
vi.mock('@/lib/api/profile', () => ({ markPasswordChanged: mocks.markPasswordChanged }));
vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: mocks.toast }) }));
vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

import { requestPasswordRecovery } from '@/lib/auth/passwordRecovery';
import { performReauth } from '@/lib/auth/reauth';
import { changePassword } from '@/lib/services/authService';
import { ChangePasswordPrompt } from '@/components/auth/ChangePasswordPrompt';

const OLD = 'Temporary-Password-1!';
const NEW = 'Correct-Horse-Battery-9!';
const ok = <T,>(value: T) => ({ ok: true as const, value });
const fail = (kind: string) => ({ ok: false as const, failure: { kind } });

beforeEach(() => {
  vi.clearAllMocks();
  mocks.webSession = true;
  mocks.getUser.mockResolvedValue({ data: { user: { id: 'u1', email: 'teacher@school.example' } }, error: null });
});

describe('password recovery request', () => {
  it('asks the ceremony and answers the same whether or not an account exists', async () => {
    mocks.requestRecovery.mockResolvedValue(ok(true));
    const outcome = await requestPasswordRecovery('anyone@school.example');
    expect(mocks.requestRecovery).toHaveBeenCalledWith('anyone@school.example');
    expect(outcome).toEqual({
      ok: true,
      notice: 'If an account exists for this email, a password reset link is on its way.',
    });
    expect(mocks.resetPasswordForEmail).not.toHaveBeenCalled();
  });

  it('tells the person when recovery is not available, without naming a provider', async () => {
    mocks.requestRecovery.mockResolvedValue(fail('unavailable'));
    const outcome = await requestPasswordRecovery('anyone@school.example');
    expect(outcome).toMatchObject({ ok: false, message: expect.stringMatching(/not available right now/i) });
  });

  it('keeps the provider email in legacy mode', async () => {
    mocks.webSession = false;
    mocks.resetPasswordForEmail.mockResolvedValue({ error: null });
    expect(await requestPasswordRecovery('a@b.example')).toMatchObject({ ok: true });
    expect(mocks.resetPasswordForEmail).toHaveBeenCalledTimes(1);
    expect(mocks.requestRecovery).not.toHaveBeenCalled();
    mocks.resetPasswordForEmail.mockResolvedValue({ error: new Error('Email address invalid') });
    expect(await requestPasswordRecovery('a@b.example')).toEqual({
      ok: false,
      message: 'Please enter a valid email address',
    });
  });
});

describe('step-up re-authentication', () => {
  it('proves the password to the ceremony and never signs in to the provider again', async () => {
    mocks.reauthenticate.mockResolvedValue(ok({ reauthenticatedAt: 't', validForSeconds: 900 }));
    expect(await performReauth(OLD)).toEqual({ required: false, success: true });
    expect(mocks.reauthenticate).toHaveBeenCalledWith(OLD);
    expect(mocks.signInWithPassword).not.toHaveBeenCalled();
    expect(mocks.updateLastReauth).toHaveBeenCalledWith('u1');
  });

  it('reports the fixed copy for a wrong password and records no freshness', async () => {
    mocks.reauthenticate.mockResolvedValue(fail('current-password-invalid'));
    expect(await performReauth('wrong')).toEqual({
      required: true,
      success: false,
      error: 'The current password is not correct.',
    });
    expect(mocks.updateLastReauth).not.toHaveBeenCalled();
  });

  it('keeps the provider sign-in check in legacy mode', async () => {
    mocks.webSession = false;
    mocks.signInWithPassword.mockResolvedValue({ error: null });
    expect(await performReauth(OLD)).toEqual({ required: false, success: true });
    expect(mocks.signInWithPassword).toHaveBeenCalledWith({ email: 'teacher@school.example', password: OLD });
    expect(mocks.reauthenticate).not.toHaveBeenCalled();
  });
});

describe('voluntary password change', () => {
  it('goes through the ceremony with the current and the new password only', async () => {
    mocks.changePassword.mockResolvedValue(ok({ signedOut: false }));
    await changePassword(OLD, NEW);
    expect(mocks.changePassword).toHaveBeenCalledWith(OLD, NEW);
    expect(mocks.signInWithPassword).not.toHaveBeenCalled();
    expect(mocks.updateUser).not.toHaveBeenCalled();
  });

  it('throws an error that carries the fixed copy', async () => {
    mocks.changePassword.mockResolvedValue(fail('locked'));
    await expect(changePassword(OLD, NEW)).rejects.toThrow(/too many password attempts/i);
  });

  it('still requires the current password', async () => {
    await expect(changePassword('', NEW)).rejects.toThrow('Current password is required');
    expect(mocks.changePassword).not.toHaveBeenCalled();
  });
});

describe('forced password change prompt', () => {
  function fill(current: string, next: string, confirm = next) {
    fireEvent.change(screen.getByLabelText(/Current \(Temporary\) Password/), { target: { value: current } });
    fireEvent.change(screen.getByPlaceholderText('Enter your new password'), { target: { value: next } });
    fireEvent.change(screen.getByPlaceholderText('Confirm your new password'), { target: { value: confirm } });
    fireEvent.click(screen.getByRole('button', { name: 'Change Password' }));
  }

  it('asks for the temporary password and proves it to the ceremony, then continues', async () => {
    mocks.changePassword.mockResolvedValue(ok({ signedOut: false }));
    const onPasswordChanged = vi.fn();
    render(<ChangePasswordPrompt onPasswordChanged={onPasswordChanged} />);
    fill(OLD, NEW);
    await waitFor(() => expect(onPasswordChanged).toHaveBeenCalledTimes(1));
    expect(mocks.changePassword).toHaveBeenCalledWith(OLD, NEW);
    expect(mocks.markPasswordChanged).not.toHaveBeenCalled();
  });

  it('does not continue when the password changed but the person must sign in again', async () => {
    mocks.changePassword.mockResolvedValue(ok({ signedOut: true }));
    const onPasswordChanged = vi.fn();
    render(<ChangePasswordPrompt onPasswordChanged={onPasswordChanged} />);
    fill(OLD, NEW);
    await waitFor(() =>
      expect(mocks.toast).toHaveBeenCalledWith(expect.objectContaining({ title: 'Password Changed' })),
    );
    expect(onPasswordChanged).not.toHaveBeenCalled();
  });

  it('shows the fixed copy for a refusal and never continues', async () => {
    mocks.changePassword.mockResolvedValue(fail('current-password-invalid'));
    const onPasswordChanged = vi.fn();
    render(<ChangePasswordPrompt onPasswordChanged={onPasswordChanged} />);
    fill('wrong', NEW);
    await waitFor(() =>
      expect(mocks.toast).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Error Changing Password',
          description: 'The current password is not correct.',
          variant: 'destructive',
        }),
      ),
    );
    expect(onPasswordChanged).not.toHaveBeenCalled();
  });

  it('refuses locally without the temporary password and without sending anything', () => {
    render(<ChangePasswordPrompt onPasswordChanged={vi.fn()} />);
    fireEvent.change(screen.getByPlaceholderText('Enter your new password'), { target: { value: NEW } });
    fireEvent.change(screen.getByPlaceholderText('Confirm your new password'), { target: { value: NEW } });
    // The browser's own `required` check normally stops this first; the handler must hold alone.
    fireEvent.submit(screen.getByRole('button', { name: 'Change Password' }).closest('form')!);
    expect(mocks.changePassword).not.toHaveBeenCalled();
    expect(mocks.toast).toHaveBeenCalledWith(expect.objectContaining({ title: 'Current Password Required' }));
  });

  it('keeps the old single-field prompt in legacy mode', async () => {
    mocks.webSession = false;
    mocks.markPasswordChanged.mockResolvedValue(undefined);
    const onPasswordChanged = vi.fn();
    render(<ChangePasswordPrompt onPasswordChanged={onPasswordChanged} />);
    expect(screen.queryByLabelText(/Current \(Temporary\) Password/)).not.toBeInTheDocument();
    fireEvent.change(screen.getByPlaceholderText('Enter your new password'), { target: { value: NEW } });
    fireEvent.change(screen.getByPlaceholderText('Confirm your new password'), { target: { value: NEW } });
    fireEvent.click(screen.getByRole('button', { name: 'Change Password' }));
    await waitFor(() => expect(onPasswordChanged).toHaveBeenCalled());
    expect(mocks.markPasswordChanged).toHaveBeenCalledWith(NEW);
    expect(mocks.changePassword).not.toHaveBeenCalled();
  });
});
