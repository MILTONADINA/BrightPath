import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, roles: [], hasRole: () => false, isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

// Mock Stripe hooks
vi.mock('@stripe/react-stripe-js', () => ({
  PaymentElement: () => <div data-testid="payment-element" />,
  useStripe: vi.fn(() => null),
  useElements: vi.fn(() => null),
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, type, ...props }: any) => (
    <button type={type} onClick={onClick} disabled={disabled} {...props}>{children}</button>
  ),
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, variant, ...props }: any) => (
    <div data-testid="alert" data-variant={variant} {...props}>{children}</div>
  ),
  AlertDescription: ({ children, ...props }: any) => <div {...props}>{children}</div>,
}));

import { StripeCardForm } from '@/components/payments/StripeCardForm';
import { useStripe, useElements } from '@stripe/react-stripe-js';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const defaultProps = {
  amount: 5000,
  currency: 'KES',
  onSuccess: vi.fn(),
  onError: vi.fn(),
};

describe('StripeCardForm', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useStripe).mockReturnValue(null);
    vi.mocked(useElements).mockReturnValue(null);
  });

  it('renders the form', () => {
    wrap(<StripeCardForm {...defaultProps} />);
    expect(screen.getByTestId('payment-element')).toBeTruthy();
  });

  it('shows the pay button with correct amount', () => {
    wrap(<StripeCardForm {...defaultProps} />);
    expect(screen.getByText('Pay KSh 5,000')).toBeTruthy();
  });

  it('shows amount to pay label', () => {
    wrap(<StripeCardForm {...defaultProps} />);
    expect(screen.getByText('Amount to pay:')).toBeTruthy();
  });

  it('shows amount value in summary box', () => {
    wrap(<StripeCardForm {...defaultProps} />);
    expect(screen.getByText('KSh 5,000')).toBeTruthy();
  });

  it('shows security notice', () => {
    wrap(<StripeCardForm {...defaultProps} />);
    expect(screen.getByText(/secured by Stripe/)).toBeTruthy();
  });

  it('disables submit button when stripe is null', () => {
    vi.mocked(useStripe).mockReturnValue(null);
    wrap(<StripeCardForm {...defaultProps} />);
    const btn = screen.getByRole('button');
    expect(btn).toHaveProperty('disabled', true);
  });

  it('renders submit button as enabled when stripe and elements are set', () => {
    const mockStripe = { confirmPayment: vi.fn() } as any;
    const mockElements = {} as any;
    vi.mocked(useStripe).mockReturnValue(mockStripe);
    vi.mocked(useElements).mockReturnValue(mockElements);
    wrap(<StripeCardForm {...defaultProps} />);
    const btn = screen.getByRole('button');
    expect(btn).toHaveProperty('disabled', false);
  });

  it('confirms the mounted Elements exactly once with the current fee route', async () => {
    const confirmPayment = vi.fn().mockResolvedValue({
      paymentIntent: { id: 'pi_confirmed', status: 'succeeded' },
    });
    const elements = { tagged: 'tenant-elements' } as any;
    vi.mocked(useStripe).mockReturnValue({ confirmPayment } as any);
    vi.mocked(useElements).mockReturnValue(elements);

    wrap(<StripeCardForm {...defaultProps} />);
    fireEvent.click(screen.getByRole('button'));

    await waitFor(() => expect(confirmPayment).toHaveBeenCalledTimes(1));
    expect(confirmPayment).toHaveBeenCalledWith({
      elements,
      confirmParams: { return_url: window.location.href },
      redirect: 'if_required',
    });
    expect(await screen.findByText(/Payment successful/)).toBeTruthy();
    expect(confirmPayment).toHaveBeenCalledTimes(1);
  });

  it('surfaces Stripe confirmation errors without reporting success', async () => {
    const onError = vi.fn();
    const onSuccess = vi.fn();
    const confirmPayment = vi.fn().mockResolvedValue({
      error: { message: 'Card was declined' },
    });
    vi.mocked(useStripe).mockReturnValue({ confirmPayment } as any);
    vi.mocked(useElements).mockReturnValue({} as any);

    wrap(<StripeCardForm amount={5000} currency="KES" onError={onError} onSuccess={onSuccess} />);
    fireEvent.click(screen.getByRole('button'));

    expect(await screen.findByText('Card was declined')).toBeTruthy();
    expect(confirmPayment).toHaveBeenCalledTimes(1);
    expect(onError).toHaveBeenCalledWith('Card was declined');
    expect(onSuccess).not.toHaveBeenCalled();
  });

  it('keeps an indeterminate processing intent single-flight until reconciliation', async () => {
    vi.useFakeTimers();
    try {
      const confirmPayment = vi.fn().mockResolvedValue({
        paymentIntent: { status: 'processing', client_secret: 'pi_secret' },
      });
      const retrievePaymentIntent = vi.fn().mockResolvedValue({
        paymentIntent: { status: 'processing' },
      });
      vi.mocked(useStripe).mockReturnValue({ confirmPayment, retrievePaymentIntent } as any);
      vi.mocked(useElements).mockReturnValue({} as any);

      wrap(<StripeCardForm {...defaultProps} />);
      fireEvent.click(screen.getByRole('button'));
      await act(async () => { await vi.runAllTimersAsync(); });

      expect(screen.getByText(/status is still pending/i)).toBeTruthy();
      expect(screen.getByRole('button')).toHaveProperty('disabled', true);
      fireEvent.click(screen.getByRole('button'));
      expect(confirmPayment).toHaveBeenCalledTimes(1);
      expect(retrievePaymentIntent).toHaveBeenCalledTimes(5);
      expect(defaultProps.onSuccess).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });

  it('allows correction and retry after a definite pre-settlement decline', async () => {
    const confirmPayment = vi.fn()
      .mockResolvedValueOnce({ error: { message: 'Card was declined' } })
      .mockResolvedValueOnce({ paymentIntent: { status: 'succeeded' } });
    vi.mocked(useStripe).mockReturnValue({ confirmPayment } as any);
    vi.mocked(useElements).mockReturnValue({} as any);

    wrap(<StripeCardForm {...defaultProps} />);
    fireEvent.click(screen.getByRole('button'));
    expect(await screen.findByText('Card was declined')).toBeTruthy();
    expect(screen.getByRole('button')).toHaveProperty('disabled', false);
    fireEvent.click(screen.getByRole('button'));

    expect(await screen.findByText(/Payment successful/)).toBeTruthy();
    expect(confirmPayment).toHaveBeenCalledTimes(2);
  });

  it('does not show error alert initially', () => {
    wrap(<StripeCardForm {...defaultProps} />);
    expect(screen.queryByText(/Payment failed/)).toBeNull();
  });

  it('renders different amounts correctly', () => {
    wrap(<StripeCardForm {...defaultProps} amount={10000} />);
    expect(screen.getByText('Pay KSh 10,000')).toBeTruthy();
  });

  it('renders payment element placeholder', () => {
    wrap(<StripeCardForm {...defaultProps} />);
    expect(screen.getByTestId('payment-element')).toBeTruthy();
  });

  /**
   * The PaymentIntent is raised in the INVOICE's currency —
   * finance-gateway-stripe.service.ts sends `currency: ctx.currency` from
   * resolveChargeContext, and `invoices.currency` is `VARCHAR(3) DEFAULT
   * 'KES'`, not a constant. This form printed a "KES" literal on both the
   * summary line and the pay button, so a Ugandan school's parent was asked to
   * confirm "Pay 250,000 KES" for a UGX 250,000 charge — a ~34x
   * misrepresentation of what the card would be debited.
   */
  it('REGRESSION: labels the charge in the intent currency, not a KES literal', () => {
    wrap(<StripeCardForm {...defaultProps} amount={250000} currency="UGX" />);
    expect(screen.getByText('Pay USh 250,000')).toBeTruthy();
    expect(screen.getByText('USh 250,000')).toBeTruthy();
    expect(document.body.textContent).not.toContain('KES');
    expect(document.body.textContent).not.toContain('KSh');
  });

  it('REGRESSION: an unlisted ISO code still renders as itself', () => {
    // formatCurrency falls through to Intl for codes outside its symbol map;
    // whatever it produces must carry the unit, never a Kenyan one.
    wrap(<StripeCardForm {...defaultProps} amount={120} currency="XOF" />);
    expect(document.body.textContent).not.toContain('KES');
    expect(document.body.textContent).toMatch(/XOF|CFA|F\u202fCFA/);
  });
});
