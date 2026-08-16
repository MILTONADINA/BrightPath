import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';

const mocks = vi.hoisted(() => ({
  event: 'INITIAL_SESSION' as string,
  session: { user: { id: 'ordinary-user' } } as unknown,
  navigate: vi.fn(),
  toast: vi.fn(),
  updateUser: vi.fn(),
  unsubscribe: vi.fn(),
}));

vi.mock('react-router-dom', () => ({ useNavigate: () => mocks.navigate }));
vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: mocks.toast }) }));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    auth: {
      onAuthStateChange: vi.fn((callback: (event: string, session: unknown) => void) => {
        callback(mocks.event, mocks.session);
        return { data: { subscription: { unsubscribe: mocks.unsubscribe } } };
      }),
      updateUser: mocks.updateUser,
    },
  },
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement>) => (
    <button {...props}>{children}</button>
  ),
}));
vi.mock('@/components/ui/input', () => ({
  Input: (props: React.InputHTMLAttributes<HTMLInputElement>) => <input {...props} />,
}));
vi.mock('@/components/ui/label', () => ({ Label: ({ children }: { children: React.ReactNode }) => <label>{children}</label> }));
vi.mock('@/components/ui/card', () => ({
  Card: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  CardContent: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  CardDescription: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  CardHeader: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  CardTitle: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock('@/components/auth/PasswordInput', () => ({
  PasswordInput: ({ value, onChange, label }: { value: string; onChange: (value: string) => void; label: string }) => (
    <label>{label}<input aria-label={label} value={value} onChange={(event) => onChange(event.target.value)} /></label>
  ),
}));

import ResetPassword from '@/pages/ResetPassword';

function renderRecoveryPage() {
  mocks.event = 'PASSWORD_RECOVERY';
  mocks.session = { user: { id: 'recovery-user' } };
  return render(<ResetPassword />);
}

function submitPassword(password: string) {
  fireEvent.change(screen.getByLabelText('New Password'), { target: { value: password } });
  fireEvent.change(screen.getByPlaceholderText('Re-enter your password'), { target: { value: password } });
  fireEvent.click(screen.getByRole('button', { name: 'Reset Password' }));
}

describe('ResetPassword', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.event = 'INITIAL_SESSION';
    mocks.session = { user: { id: 'ordinary-user' } };
    mocks.updateUser.mockResolvedValue({ error: null });
  });

  it('rejects an ordinary authenticated session as recovery authorization', async () => {
    render(<ResetPassword />);

    await waitFor(() => expect(mocks.navigate).toHaveBeenCalledWith('/auth'));
    expect(screen.queryByText('Reset Your Password')).not.toBeInTheDocument();
    expect(mocks.updateUser).not.toHaveBeenCalled();
  });

  it.each(['GoodPass1!', 'GoodPass1!x'])('rejects a policy-complete %s password below 12 characters', async (password) => {
    renderRecoveryPage();
    expect(screen.getByText('At least 12 characters')).toBeInTheDocument();

    submitPassword(password);

    await waitFor(() => expect(mocks.toast).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Password Requirements Not Met' }),
    ));
    expect(mocks.updateUser).not.toHaveBeenCalled();
  });

  it('accepts a provider-verified recovery transition and a valid 12-character password', async () => {
    renderRecoveryPage();
    const password = 'GoodPass1!xy';

    submitPassword(password);

    await waitFor(() => expect(mocks.updateUser).toHaveBeenCalledWith({ password }));
    expect(mocks.navigate).toHaveBeenCalledWith('/auth');
  });
});
