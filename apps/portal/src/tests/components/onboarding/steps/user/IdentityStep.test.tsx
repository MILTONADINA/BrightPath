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
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' },
    user: { id: 'u1', email: 'test@example.com' },
    isLoading: false,
  }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: vi.fn() }) }));

vi.mock('@/lib/auth/passkey', () => ({
  registerPasskey: vi.fn().mockResolvedValue({ success: true }),
  isWebAuthnSupported: vi.fn().mockReturnValue(true),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="card-content" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="card-header" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <h2 data-testid="card-title" {...props}>{children}</h2>,
  CardDescription: ({ children, ...props }: any) => <p data-testid="card-description" {...props}>{children}</p>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, type, 'aria-label': ariaLabel, ...props }: any) => (
    <button
      data-testid="button"
      onClick={onClick}
      disabled={disabled}
      type={type}
      aria-label={ariaLabel}
      {...props}
    >{children}</button>
  ),
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ id, type, ...props }: any) => (
    <input data-testid={`input-${id || 'field'}`} id={id} type={type} {...props} />
  ),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor, ...props }: any) => <label data-testid="label" htmlFor={htmlFor} {...props}>{children}</label>,
}));

vi.mock('@/components/ui/switch', () => ({
  Switch: ({ id, checked, onCheckedChange, ...props }: any) => (
    <input
      type="checkbox"
      data-testid={`switch-${id || 'field'}`}
      id={id}
      checked={checked}
      onChange={(e) => onCheckedChange?.(e.target.checked)}
      {...props}
    />
  ),
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, value, onValueChange }: any) => <div data-testid="tabs" data-value={value}>{children}</div>,
  TabsList: ({ children }: any) => <div data-testid="tabs-list">{children}</div>,
  TabsTrigger: ({ children, value }: any) => <button data-testid={`tab-${value}`}>{children}</button>,
  TabsContent: ({ children, value }: any) => <div data-testid={`tab-content-${value}`}>{children}</div>,
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, ...props }: any) => <div data-testid="alert" {...props}>{children}</div>,
  AlertDescription: ({ children }: any) => <div data-testid="alert-description">{children}</div>,
}));

import { IdentityStep } from '@/components/onboarding/steps/user/IdentityStep';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const defaultProps = {
  onNext: vi.fn(),
  correlationId: 'corr-test-123',
  stepNumber: 3,
  totalSteps: 6,
};

describe('IdentityStep', () => {
  beforeEach(() => { vi.clearAllMocks(); });

  it('renders without crashing', () => {
    const { container } = wrap(<IdentityStep {...defaultProps} />);
    expect(container).toBeTruthy();
  });

  it('shows Secure Your Account title', () => {
    wrap(<IdentityStep {...defaultProps} />);
    expect(screen.getByText('Secure Your Account')).toBeTruthy();
  });

  it('shows card description about password and MFA', () => {
    wrap(<IdentityStep {...defaultProps} />);
    expect(screen.getByText(/Set up your password/)).toBeTruthy();
  });

  it('renders tabs component with Password and Passkey tabs', () => {
    wrap(<IdentityStep {...defaultProps} />);
    expect(screen.getByTestId('tabs')).toBeTruthy();
  });

  it('renders Password tab trigger', () => {
    wrap(<IdentityStep {...defaultProps} />);
    expect(screen.getByTestId('tab-password')).toBeTruthy();
  });

  it('renders Passkey tab trigger', () => {
    wrap(<IdentityStep {...defaultProps} />);
    expect(screen.getByTestId('tab-passkey')).toBeTruthy();
  });

  it('shows Password tab content', () => {
    wrap(<IdentityStep {...defaultProps} />);
    expect(screen.getByTestId('tab-content-password')).toBeTruthy();
  });

  it('shows Passkey tab content', () => {
    wrap(<IdentityStep {...defaultProps} />);
    expect(screen.getByTestId('tab-content-passkey')).toBeTruthy();
  });

  it('renders Password label', () => {
    wrap(<IdentityStep {...defaultProps} />);
    expect(screen.getByText('Password *')).toBeTruthy();
  });

  it('renders Confirm Password label', () => {
    wrap(<IdentityStep {...defaultProps} />);
    expect(screen.getByText('Confirm Password *')).toBeTruthy();
  });

  it('renders MFA switch', () => {
    wrap(<IdentityStep {...defaultProps} />);
    expect(screen.getByTestId('switch-mfa')).toBeTruthy();
  });

  it('shows Multi-Factor Authentication label', () => {
    wrap(<IdentityStep {...defaultProps} />);
    expect(screen.getByText('Multi-Factor Authentication')).toBeTruthy();
  });

  it('shows Set Password & Continue button', () => {
    wrap(<IdentityStep {...defaultProps} />);
    expect(screen.getByText('Set Password & Continue')).toBeTruthy();
  });

  it('shows alert about password requirements', () => {
    wrap(<IdentityStep {...defaultProps} />);
    const alerts = screen.getAllByTestId('alert');
    expect(alerts.length).toBeGreaterThan(0);
  });

  it('shows Set Up Passkey button in passkey tab content', () => {
    wrap(<IdentityStep {...defaultProps} />);
    expect(screen.getByText('Set Up Passkey')).toBeTruthy();
  });
});
