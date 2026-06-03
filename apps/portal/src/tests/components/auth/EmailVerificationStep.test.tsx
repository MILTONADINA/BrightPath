import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: vi.fn() }) }));

vi.mock('@/lib/api/verification', () => ({
  generateVerificationCode: vi.fn().mockResolvedValue({ success: true, code: '123456' }),
  verifyEmailCode: vi.fn().mockResolvedValue({ success: true }),
  resendVerificationCode: vi.fn().mockResolvedValue({ success: true }),
}));

vi.mock('@/lib/services/edgeFunctionService', () => ({
  sendVerificationEmail: vi.fn().mockResolvedValue({}),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="card-content" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="card-description" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="card-header" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="card-title" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, ...props }: any) => (
    <button data-testid="button" onClick={onClick} disabled={disabled} {...props}>{children}</button>
  ),
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, ...props }: any) => <div data-testid="alert" {...props}>{children}</div>,
  AlertDescription: ({ children, ...props }: any) => <div data-testid="alert-description" {...props}>{children}</div>,
}));

vi.mock('@/components/auth/VerificationCodeInput', () => ({
  VerificationCodeInput: ({ code, isVerifying, onVerify, ...props }: any) => (
    <div data-testid="verification-code-input" />
  ),
  ResendSection: ({ isResending, resendCooldown, onResend, ...props }: any) => (
    <div data-testid="resend-section" />
  ),
}));

import { EmailVerificationStep } from '@/components/auth/EmailVerificationStep';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('EmailVerificationStep', () => {
  it('renders without crashing', () => {
    const { container } = wrap(
      <EmailVerificationStep
        email="alice@example.com"
        userId="user-1"
        onVerified={vi.fn()}
      />
    );
    expect(container).toBeTruthy();
  });

  it('shows Verify Your Email title', () => {
    const { getByText } = wrap(
      <EmailVerificationStep
        email="alice@example.com"
        userId="user-1"
        onVerified={vi.fn()}
      />
    );
    expect(getByText('Verify Your Email')).toBeTruthy();
  });

  it('shows the email address in the description', () => {
    const { getByText } = wrap(
      <EmailVerificationStep
        email="alice@example.com"
        userId="user-1"
        onVerified={vi.fn()}
      />
    );
    expect(getByText('alice@example.com')).toBeTruthy();
  });

  it('renders verification code input', () => {
    const { getByTestId } = wrap(
      <EmailVerificationStep
        email="alice@example.com"
        userId="user-1"
        onVerified={vi.fn()}
      />
    );
    expect(getByTestId('verification-code-input')).toBeTruthy();
  });

  it('renders resend section', () => {
    const { getByTestId } = wrap(
      <EmailVerificationStep
        email="alice@example.com"
        userId="user-1"
        onVerified={vi.fn()}
      />
    );
    expect(getByTestId('resend-section')).toBeTruthy();
  });

  it('shows Back to Signup button when onBack provided', () => {
    const { getByText } = wrap(
      <EmailVerificationStep
        email="alice@example.com"
        userId="user-1"
        onVerified={vi.fn()}
        onBack={vi.fn()}
      />
    );
    expect(getByText(/back to signup/i)).toBeTruthy();
  });

  it('does not show Back button when onBack not provided', () => {
    const { queryByText } = wrap(
      <EmailVerificationStep
        email="alice@example.com"
        userId="user-1"
        onVerified={vi.fn()}
      />
    );
    expect(queryByText(/back to signup/i)).toBeNull();
  });
});
