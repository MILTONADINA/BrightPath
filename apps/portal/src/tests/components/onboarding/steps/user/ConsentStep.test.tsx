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
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, user: { id: 'u1' }, isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: vi.fn() }) }));

vi.mock('@/lib/auth/authService', () => ({
  getUser: vi.fn().mockResolvedValue({ id: 'u1', email: 'test@example.com' }),
  updateUser: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/lib/api/profile', () => ({
  updateMyConsents: vi.fn().mockResolvedValue(undefined),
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

vi.mock('@/components/ui/checkbox', () => ({
  Checkbox: ({ id, checked, onCheckedChange, ...props }: any) => (
    <input
      type="checkbox"
      data-testid={`checkbox-${id || 'field'}`}
      id={id}
      checked={checked}
      onChange={(e) => onCheckedChange?.(e.target.checked)}
      {...props}
    />
  ),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor, ...props }: any) => <label data-testid="label" htmlFor={htmlFor} {...props}>{children}</label>,
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, ...props }: any) => <div data-testid="alert" {...props}>{children}</div>,
  AlertDescription: ({ children }: any) => <div data-testid="alert-description">{children}</div>,
}));

import { ConsentStep } from '@/components/onboarding/steps/user/ConsentStep';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const defaultProps = {
  onNext: vi.fn(),
  correlationId: 'corr-test-123',
  stepNumber: 2,
  totalSteps: 6,
};

describe('ConsentStep', () => {
  beforeEach(() => { vi.clearAllMocks(); });

  it('renders without crashing', () => {
    const { container } = wrap(<ConsentStep {...defaultProps} />);
    expect(container).toBeTruthy();
  });

  it('shows Terms & Consent title', () => {
    wrap(<ConsentStep {...defaultProps} />);
    expect(screen.getByText('Terms & Consent')).toBeTruthy();
  });

  it('shows card description about reviewing policies', () => {
    wrap(<ConsentStep {...defaultProps} />);
    expect(screen.getByText(/Please review and accept our policies/)).toBeTruthy();
  });

  it('renders terms accepted checkbox', () => {
    wrap(<ConsentStep {...defaultProps} />);
    expect(screen.getByTestId('checkbox-termsAccepted')).toBeTruthy();
  });

  it('renders privacy accepted checkbox', () => {
    wrap(<ConsentStep {...defaultProps} />);
    expect(screen.getByTestId('checkbox-privacyAccepted')).toBeTruthy();
  });

  it('renders data processing accepted checkbox', () => {
    wrap(<ConsentStep {...defaultProps} />);
    expect(screen.getByTestId('checkbox-dataProcessingAccepted')).toBeTruthy();
  });

  it('renders communications opt-in checkbox', () => {
    wrap(<ConsentStep {...defaultProps} />);
    expect(screen.getByTestId('checkbox-communicationsOptIn')).toBeTruthy();
  });

  it('shows Terms and Conditions link text', () => {
    wrap(<ConsentStep {...defaultProps} />);
    expect(screen.getByText('Terms and Conditions')).toBeTruthy();
  });

  it('shows Privacy Policy link text', () => {
    wrap(<ConsentStep {...defaultProps} />);
    expect(screen.getByText('Privacy Policy')).toBeTruthy();
  });

  it('shows Accept & Continue button', () => {
    wrap(<ConsentStep {...defaultProps} />);
    expect(screen.getByText('Accept & Continue')).toBeTruthy();
  });

  it('shows privacy matters alert', () => {
    wrap(<ConsentStep {...defaultProps} />);
    expect(screen.getByTestId('alert')).toBeTruthy();
  });

  it('shows Your Privacy Matters text in alert', () => {
    wrap(<ConsentStep {...defaultProps} />);
    expect(screen.getByText('Your Privacy Matters')).toBeTruthy();
  });

  it('Accept & Continue button is disabled when checkboxes unchecked', () => {
    wrap(<ConsentStep {...defaultProps} />);
    const btn = screen.getByText('Accept & Continue').closest('button');
    expect(btn?.disabled).toBe(true);
  });

  it('shows required fields note', () => {
    wrap(<ConsentStep {...defaultProps} />);
    expect(screen.getByText(/Required fields must be accepted/)).toBeTruthy();
  });
});
