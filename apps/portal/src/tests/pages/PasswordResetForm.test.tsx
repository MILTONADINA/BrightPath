import { describe, it, expect, vi } from 'vitest';
import type React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';

import { RedirectMessage, PasswordResetForm } from '@/pages/PasswordResetForm';

const props = (over: Partial<React.ComponentProps<typeof PasswordResetForm>> = {}) => ({
  resetEmail: 'amina@school.edu',
  setResetEmail: vi.fn(),
  isResettingPassword: false,
  handlePasswordReset: vi.fn((e: React.FormEvent) => e.preventDefault()),
  onBack: vi.fn(),
  ...over,
});

describe('RedirectMessage', () => {
  it('tells an already-signed-in user they are being redirected, with a progress indicator', () => {
    render(<RedirectMessage />);
    expect(screen.getByText('Already Logged In')).toBeInTheDocument();
    expect(screen.getByText('Redirecting you to your dashboard...')).toBeInTheDocument();
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
  });
});

describe('PasswordResetForm', () => {
  it('shows the email field bound to resetEmail and reports edits through setResetEmail', () => {
    const p = props();
    render(<PasswordResetForm {...p} />);
    expect(screen.getByText('Reset Password')).toBeInTheDocument();
    const email = screen.getByLabelText(/Email address/);
    expect(email).toHaveValue('amina@school.edu');
    fireEvent.change(email, { target: { value: 'b@school.edu' } });
    expect(p.setResetEmail).toHaveBeenCalledWith('b@school.edu');
  });

  it('submits through handlePasswordReset and goes back through onBack', () => {
    const p = props();
    render(<PasswordResetForm {...p} />);
    fireEvent.click(screen.getByRole('button', { name: 'Send Reset Link' }));
    expect(p.handlePasswordReset).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Back to Login' }));
    expect(p.onBack).toHaveBeenCalledTimes(1);
  });

  it('disables the submit button and shows progress while the reset is in flight', () => {
    render(<PasswordResetForm {...props({ isResettingPassword: true })} />);
    expect(screen.getByRole('button', { name: 'Send Reset Link' })).toBeDisabled();
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
  });
});
