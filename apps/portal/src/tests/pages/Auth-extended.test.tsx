/**
 * Tests for Auth.tsx page component
 *
 * Tests login form, password reset, navigation, and error handling.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';

// Mock dependencies
const mockNavigate = vi.fn();
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

const mockLoginWithUsernameOrEmail = vi.fn();
vi.mock('@/lib/auth/usernameAuth', () => ({
  loginWithUsernameOrEmail: (...args: unknown[]) => mockLoginWithUsernameOrEmail(...args),
}));

const mockResetPassword = vi.fn();
vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    auth: {
      resetPasswordForEmail: (...args: unknown[]) => mockResetPassword(...args),
    },
  },
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { error: vi.fn(), warn: vi.fn(), log: vi.fn() },
}));

const mockToast = vi.fn();
vi.mock('@/hooks/useToast', () => ({
  useToast: () => ({ toast: mockToast }),
}));

vi.mock('@/hooks/useAuthRedirect', () => ({
  useAuthRedirect: () => ({
    user: null,
    showRedirectMessage: false,
  }),
}));

vi.mock('./PasswordResetForm', () => ({
  PasswordResetForm: ({ resetEmail, setResetEmail, handlePasswordReset, onBack, isResettingPassword }: any) => (
    <div data-testid="password-reset-form">
      <input data-testid="reset-email" value={resetEmail} onChange={(e: any) => setResetEmail(e.target.value)} />
      <button data-testid="reset-submit" onClick={handlePasswordReset} disabled={isResettingPassword}>Reset</button>
      <button data-testid="reset-back" onClick={onBack}>Back</button>
    </div>
  ),
  RedirectMessage: () => <div data-testid="redirect-message">Redirecting...</div>,
}));

vi.mock('@/components/auth/PasswordInput', () => ({
  PasswordInput: ({ id, value, onChange, ...props }: any) => (
    <input
      data-testid={id}
      id={id}
      type="password"
      value={value}
      onChange={(e: any) => onChange(e.target.value)}
      {...props}
    />
  ),
}));

vi.mock('@/components/auth/SocialLoginButtons', () => ({
  SocialLoginButtons: () => <div data-testid="social-buttons">Social</div>,
}));

import Auth from '@/pages/Auth';

function renderAuth() {
  return render(
    <MemoryRouter>
      <Auth />
    </MemoryRouter>
  );
}

describe('Auth Page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should render login form', () => {
    renderAuth();
    expect(screen.getByText('School Portal Login')).toBeDefined();
    expect(screen.getByLabelText(/email or username/i)).toBeDefined();
    expect(screen.getByText('Sign in')).toBeDefined();
  });

  it('should render social login buttons', () => {
    renderAuth();
    expect(screen.getByTestId('social-buttons')).toBeDefined();
  });

  it('should handle successful login', async () => {
    mockLoginWithUsernameOrEmail.mockResolvedValue({ success: true });

    renderAuth();

    const emailInput = screen.getByLabelText(/email or username/i);
    const passwordInput = screen.getByTestId('password');
    const submitBtn = screen.getByText('Sign in');

    fireEvent.change(emailInput, { target: { value: 'user@test.com' } });
    fireEvent.change(passwordInput, { target: { value: 'password123' } });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(mockLoginWithUsernameOrEmail).toHaveBeenCalledWith('user@test.com', 'password123');
    });
  });

  it('should handle login failure', async () => {
    mockLoginWithUsernameOrEmail.mockResolvedValue({ success: false, error: 'Invalid credentials' });

    renderAuth();

    fireEvent.change(screen.getByLabelText(/email or username/i), { target: { value: 'bad@test.com' } });
    fireEvent.change(screen.getByTestId('password'), { target: { value: 'wrong' } });
    fireEvent.click(screen.getByText('Sign in'));

    await waitFor(() => {
      expect(mockLoginWithUsernameOrEmail).toHaveBeenCalled();
    });
  });

  it('should handle login exception', async () => {
    mockLoginWithUsernameOrEmail.mockRejectedValue(new Error('Network error'));

    renderAuth();

    fireEvent.change(screen.getByLabelText(/email or username/i), { target: { value: 'user@test.com' } });
    fireEvent.change(screen.getByTestId('password'), { target: { value: 'pass' } });
    fireEvent.click(screen.getByText('Sign in'));

    await waitFor(() => {
      expect(mockLoginWithUsernameOrEmail).toHaveBeenCalled();
    });
  });

  it('should navigate to signup page', () => {
    renderAuth();
    const signupBtn = screen.getByText('Sign up');
    fireEvent.click(signupBtn);
    expect(mockNavigate).toHaveBeenCalledWith('/school-admin/signup');
  });

  it('should navigate to accept invitation page', () => {
    renderAuth();
    const inviteBtn = screen.getByText('Have an invitation? Activate your account');
    fireEvent.click(inviteBtn);
    expect(mockNavigate).toHaveBeenCalledWith('/accept-invitation');
  });

  it('should navigate to resume signup page', () => {
    renderAuth();
    const resumeLink = screen.getByText(/Started signing up\? Resume your registration/i);
    fireEvent.click(resumeLink);
    expect(mockNavigate).toHaveBeenCalledWith('/resume-signup');
  });

  it('should show forgot password link', () => {
    renderAuth();
    expect(screen.getByText('Forgot password?')).toBeDefined();
  });

  it('should show footer info text', () => {
    renderAuth();
    expect(screen.getByText(/Staff, students, and parents are added by school administrators/)).toBeDefined();
    expect(screen.getByText(/Contact your IT department if you need access/)).toBeDefined();
  });
});
