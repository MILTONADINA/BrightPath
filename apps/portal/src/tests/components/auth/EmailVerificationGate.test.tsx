import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

const gate = vi.hoisted(() => ({
  user: { id: 'u1', email: 'head@school.test' } as { id: string; email?: string },
  resend: vi.fn<(email: string) => Promise<void>>(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
}));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: gate.user }) }));
vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));
vi.mock('@/lib/auth/authService', () => ({ resendVerificationEmail: gate.resend }));
vi.mock('sonner', () => ({ toast: { success: gate.toastSuccess, error: gate.toastError } }));

import { EmailVerificationGate } from '@/components/auth/EmailVerificationGate';

beforeEach(() => {
  gate.user = { id: 'u1', email: 'head@school.test' };
  gate.resend.mockReset();
  gate.toastSuccess.mockReset();
  gate.toastError.mockReset();
});

describe('EmailVerificationGate', () => {
  it('names the address the verification link was sent to and offers refresh and resend', () => {
    render(<EmailVerificationGate />);
    expect(screen.getByText('Verify Your Email')).toBeInTheDocument();
    expect(screen.getByText('head@school.test')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /I've Verified - Refresh/ })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Resend Verification Email' })).toBeEnabled();
  });

  it('resends to the signed-in address, confirms, and then enforces a 60 second cooldown', async () => {
    gate.resend.mockResolvedValue(undefined);
    render(<EmailVerificationGate />);
    fireEvent.click(screen.getByRole('button', { name: 'Resend Verification Email' }));
    expect(gate.resend).toHaveBeenCalledWith('head@school.test');
    const cooling = await screen.findByRole('button', { name: 'Resend in 60s' });
    expect(cooling).toBeDisabled();
    expect(gate.toastSuccess).toHaveBeenCalledWith('Verification email sent! Please check your inbox.');
    fireEvent.click(cooling);
    expect(gate.resend).toHaveBeenCalledTimes(1);
  });

  it('reports a failed resend and starts no cooldown', async () => {
    gate.resend.mockRejectedValue(new Error('Email verification resend is unavailable'));
    render(<EmailVerificationGate />);
    fireEvent.click(screen.getByRole('button', { name: 'Resend Verification Email' }));
    await waitFor(() => expect(gate.toastError).toHaveBeenCalledWith('Email verification resend is unavailable'));
    expect(await screen.findByRole('button', { name: 'Resend Verification Email' })).toBeEnabled();
    expect(gate.toastSuccess).not.toHaveBeenCalled();
  });

  it('does not call the resend operation when there is no email address', () => {
    gate.user = { id: 'u1' };
    render(<EmailVerificationGate />);
    fireEvent.click(screen.getByRole('button', { name: 'Resend Verification Email' }));
    expect(gate.resend).not.toHaveBeenCalled();
  });
});
