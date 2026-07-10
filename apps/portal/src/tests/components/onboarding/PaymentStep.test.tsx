import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1' },
    roles: [],
    hasRole: () => false,
    isLoading: false,
  }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/useToast', () => ({
  useToast: () => ({ toast: vi.fn() }),
}));

vi.mock('@/lib/services/edgeFunctionService', () => ({
  generateSubscriptionInvoice: vi.fn().mockResolvedValue({ invoice: { id: 'inv1' } }),
  initiateMpesaPayment: vi.fn().mockResolvedValue({ CheckoutRequestID: 'req1' }),
  // Real edge contract is snake_case only — no `clientSecret`. A mock that
  // also returned `clientSecret` would mask the init reading the wrong key.
  createStripePaymentIntent: vi.fn().mockResolvedValue({ client_secret: 'secret_123', payment_intent_id: 'pi_123', success: true }),
}));

vi.mock('@/lib/api/payments', () => ({
  getPlatformStripeSettings: vi.fn().mockResolvedValue({ enabled: true, publishable_key: 'pk_test' }),
  getCurrentProfile: vi.fn().mockResolvedValue({ tenant_id: 't1' }),
}));

vi.mock('@/lib/entitlements/planService', () => ({
  subscribeToPlan: vi.fn().mockResolvedValue({ id: 'sub1' }),
}));

vi.mock('@/components/onboarding/PaymentMethodForms', () => ({
  CardPaymentForm: ({ stripeError }: { stripeError: string | null }) => (
    <div data-testid="card-payment-form">{stripeError || 'Card form'}</div>
  ),
  MpesaPaymentForm: ({ phoneNumber, onPhoneChange }: { phoneNumber: string; onPhoneChange: (v: string) => void }) => (
    <div data-testid="mpesa-form">
      <input data-testid="phone-input" value={phoneNumber} onChange={e => onPhoneChange(e.target.value)} />
    </div>
  ),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children }: { children: React.ReactNode }) => <div data-testid="card">{children}</div>,
  CardContent: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  CardHeader: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  CardTitle: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  CardDescription: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, variant }: { children: React.ReactNode; onClick?: () => void; disabled?: boolean; variant?: string }) => (
    <button onClick={onClick} disabled={disabled} data-variant={variant}>{children}</button>
  ),
}));

vi.mock('@/components/ui/radio-group', () => ({
  RadioGroup: ({ children, value, onValueChange }: { children: React.ReactNode; value: string; onValueChange: (v: string) => void }) => (
    <div data-testid="radio-group" data-value={value}>{children}</div>
  ),
  RadioGroupItem: ({ value, id }: { value: string; id: string }) => (
    <input type="radio" data-testid={`radio-${value}`} id={id} value={value} onChange={() => {}} />
  ),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor }: { children: React.ReactNode; htmlFor?: string }) => <label htmlFor={htmlFor}>{children}</label>,
}));

import { PaymentStep } from '@/components/onboarding/PaymentStep';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const defaultProps = {
  onNext: vi.fn(),
  onBack: vi.fn(),
  planId: 'plan-gold',
  planDetails: {
    name: 'Gold Plan',
    pricing: { monthly: 5000, annual: 50000, base_monthly: 5000 },
  },
};

describe('PaymentStep', () => {
  beforeEach(() => { vi.clearAllMocks(); });

  it('renders without crashing', () => {
    const { container } = wrap(<PaymentStep {...defaultProps} />);
    expect(container).toBeTruthy();
  });

  it('shows Complete Payment heading', () => {
    wrap(<PaymentStep {...defaultProps} />);
    expect(screen.getByText('Complete Payment')).toBeTruthy();
  });

  it('shows plan name in subtitle', () => {
    wrap(<PaymentStep {...defaultProps} />);
    expect(screen.getByText(/Gold Plan/)).toBeTruthy();
  });

  it('shows amount in KES', () => {
    wrap(<PaymentStep {...defaultProps} />);
    // Amount appears in both the card description and the pay button
    const amountTexts = screen.getAllByText(/KES/);
    expect(amountTexts.length).toBeGreaterThan(0);
  });

  it('shows Payment Details card', () => {
    wrap(<PaymentStep {...defaultProps} />);
    expect(screen.getByText('Payment Details')).toBeTruthy();
  });

  it('renders Back button', () => {
    wrap(<PaymentStep {...defaultProps} />);
    expect(screen.getByText('Back')).toBeTruthy();
  });

  it('calls onBack when Back button is clicked', () => {
    const onBack = vi.fn();
    wrap(<PaymentStep {...defaultProps} onBack={onBack} />);
    fireEvent.click(screen.getByText('Back'));
    expect(onBack).toHaveBeenCalled();
  });

  it('shows credit/debit card radio option', () => {
    wrap(<PaymentStep {...defaultProps} />);
    expect(screen.getByText(/Credit\/Debit Card/)).toBeTruthy();
  });

  it('shows M-Pesa radio option', () => {
    wrap(<PaymentStep {...defaultProps} />);
    expect(screen.getByText('M-Pesa')).toBeTruthy();
  });

  it('does not show Bank Transfer radio option (fail-closed: unsupported)', () => {
    wrap(<PaymentStep {...defaultProps} />);
    expect(screen.queryByText('Bank Transfer')).toBeNull();
  });

  it('shows CardPaymentForm by default (card method)', () => {
    wrap(<PaymentStep {...defaultProps} />);
    expect(screen.getByTestId('card-payment-form')).toBeTruthy();
  });

  it('shows payment button with amount', () => {
    wrap(<PaymentStep {...defaultProps} />);
    expect(screen.getByText(/Pay.*KES/)).toBeTruthy();
  });

  it('renders with no planDetails', () => {
    wrap(<PaymentStep onNext={vi.fn()} onBack={vi.fn()} planId="plan-basic" />);
    expect(screen.getByText(/your plan/)).toBeTruthy();
  });

  it('initializes Stripe from snake_case client_secret without a "create payment intent" error', async () => {
    wrap(<PaymentStep {...defaultProps} />);
    // The edge function returns snake_case `client_secret`; reading `clientSecret`
    // (the old bug) left it undefined and threw "Failed to create payment intent".
    await waitFor(() => {
      expect(screen.getByTestId('card-payment-form').textContent).not.toContain('Failed to create payment intent');
    });
  });
});
