import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, user: { id: 'u1', email: 'test@example.com' }, isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: vi.fn() }) }));

vi.mock('@/lib/backend-api', () => ({
  backendApi: { post: vi.fn().mockResolvedValue({ data: { success: true, verificationId: 'vid-1' } }) },
}));

vi.mock('@/lib/analytics', () => ({
  Analytics: { trackOnboardingStepCompleted: vi.fn().mockResolvedValue(undefined) },
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="card-content" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="card-header" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <h2 data-testid="card-title" {...props}>{children}</h2>,
  CardDescription: ({ children, ...props }: any) => <p data-testid="card-description" {...props}>{children}</p>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, type, ...props }: any) => (
    <button data-testid="button" onClick={onClick} disabled={disabled} type={type} {...props}>{children}</button>
  ),
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ id, placeholder, disabled, ...props }: any) => (
    <input data-testid={`input-${id || 'field'}`} id={id} placeholder={placeholder} disabled={disabled} {...props} />
  ),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor, ...props }: any) => <label data-testid="label" htmlFor={htmlFor} {...props}>{children}</label>,
}));

vi.mock('@/components/ui/input-otp', () => ({
  InputOTP: ({ children, maxLength, value, onChange }: any) => (
    <div data-testid="input-otp" data-maxlength={maxLength}>
      <input data-testid="otp-input" value={value} onChange={(e) => onChange?.(e.target.value)} />
      {children}
    </div>
  ),
  InputOTPGroup: ({ children }: any) => <div data-testid="otp-group">{children}</div>,
  InputOTPSlot: ({ index }: any) => <div data-testid={`otp-slot-${index}`} />,
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, ...props }: any) => <div data-testid="alert" {...props}>{children}</div>,
  AlertDescription: ({ children }: any) => <div data-testid="alert-description">{children}</div>,
}));

import { ActivationStep } from '@/components/onboarding/steps/user/ActivationStep';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const defaultProps = {
  onNext: vi.fn(),
  correlationId: 'corr-test-123',
  stepNumber: 1,
  totalSteps: 6,
};

describe('ActivationStep', () => {
  beforeEach(() => { vi.clearAllMocks(); });

  it('renders without crashing', () => {
    const { container } = wrap(<ActivationStep {...defaultProps} />);
    expect(container).toBeTruthy();
  });

  it('shows Verify Your Account title', () => {
    wrap(<ActivationStep {...defaultProps} />);
    expect(screen.getByText('Verify Your Account')).toBeTruthy();
  });

  it('shows card description about verification', () => {
    wrap(<ActivationStep {...defaultProps} />);
    expect(screen.getByText(/Enter your email or phone number/)).toBeTruthy();
  });

  it('renders identifier input field', () => {
    wrap(<ActivationStep {...defaultProps} />);
    expect(screen.getByTestId('input-identifier')).toBeTruthy();
  });

  it('renders Send Verification Code button initially', () => {
    wrap(<ActivationStep {...defaultProps} />);
    expect(screen.getByText('Send Verification Code')).toBeTruthy();
  });

  it('shows Email or Phone Number label', () => {
    wrap(<ActivationStep {...defaultProps} />);
    expect(screen.getByText('Email or Phone Number *')).toBeTruthy();
  });

  it('shows card header', () => {
    wrap(<ActivationStep {...defaultProps} />);
    expect(screen.getByTestId('card-header')).toBeTruthy();
  });

  it('shows card content', () => {
    wrap(<ActivationStep {...defaultProps} />);
    expect(screen.getByTestId('card-content')).toBeTruthy();
  });

  it('identifier input has correct placeholder', () => {
    wrap(<ActivationStep {...defaultProps} />);
    const input = screen.getByTestId('input-identifier') as HTMLInputElement;
    expect(input.placeholder).toBe('you@example.com or +254700000000');
  });

  it('shows verification code footer note', () => {
    wrap(<ActivationStep {...defaultProps} />);
    expect(screen.getByText(/A verification code will be sent/)).toBeTruthy();
  });

  it('Send Verification Code button is disabled when no identifier', () => {
    wrap(<ActivationStep {...defaultProps} />);
    const btn = screen.getByText('Send Verification Code').closest('button');
    expect(btn?.disabled).toBe(true);
  });
});
