import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const stripe = vi.hoisted(() => ({
  // What createStripeIntent ACTUALLY resolves with. The page used to read
  // `paymentId` and `checkoutUrl`; only one of those exists, and the other
  // never did — a PaymentIntent has no hosted checkout URL.
  intent: {
    success: true,
    clientSecret: 'cs_test_1',
    paymentIntentId: 'pi_test_1',
    publishableKey: 'pk_test_1',
    paymentId: 'pay-uuid-1',
  } as Record<string, unknown>,
  status: null as unknown,
  statusError: null as Error | null,
  refetchStatus: vi.fn(),
  mutate: vi.fn((_vars: unknown, opts?: { onSuccess?: (d: unknown) => void }) =>
    opts?.onSuccess?.(stripe.intent),
  ),
}));

vi.mock('@/hooks/useStripe', () => ({
  useInitiateStripePayment: () => ({ mutate: stripe.mutate, isPending: false }),
  useStripePaymentStatus: () => ({
    data: stripe.status,
    isLoading: false,
    error: stripe.statusError,
    refetch: stripe.refetchStatus,
  }),
}));

vi.mock('@/components/payments/StripeProvider', () => ({
  StripeProvider: ({ children, ...props }: any) => <div data-testid="stripe-provider" {...props}>{children}</div>,
}));
vi.mock('@/components/payments/StripeCardForm', () => ({
  StripeCardForm: () => <div data-testid="stripe-card-form" />,
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>
}));

// Real <input>/<button>: the page's disabled-until-filled guard and onChange
// handlers are part of what these tests exercise, and a <div> stub cannot
// express either.
vi.mock('@/components/ui/input', () => ({
  Input: (props: any) => <input data-testid="input" {...props} />
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <div data-testid="label" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

import StripePaymentsManager from '@/pages/finance/StripePaymentsManager';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('StripePaymentsManager', () => {
  it('keeps Pay with Stripe disabled until invoice and amount are filled, then initiates with the exact amount string', () => {
    stripe.mutate.mockClear();
    stripe.status = null;
    stripe.statusError = null;
    const view = wrap(<StripePaymentsManager />);
    expect(view.getByText('Not started')).toBeTruthy();
    const pay = view.getByText('Pay with Stripe').closest('button') as HTMLButtonElement;
    expect(pay.disabled).toBe(true);

    fireEvent.change(view.getByPlaceholderText('Enter invoice ID'), { target: { value: 'inv-9' } });
    expect(pay.disabled).toBe(true);
    fireEvent.change(view.getByPlaceholderText('e.g. 5000'), { target: { value: '1250.50' } });
    expect(pay.disabled).toBe(false);
    expect(stripe.mutate).not.toHaveBeenCalled();

    fireEvent.click(pay);
    expect(stripe.mutate).toHaveBeenCalledWith({ invoiceId: 'inv-9', amount: '1250.50' }, expect.any(Object));
  });

  // The page created a LIVE PaymentIntent and a pending payments row, then
  // dead-ended: both success guards read fields the endpoint has never emitted,
  // so no card form opened, the Status tile stayed "Not started", and a toast
  // told the operator to "complete the payment" with no way to do so.
  describe('REGRESSION: the intent is completable', () => {
    beforeEach(() => {
      stripe.mutate.mockClear();
      stripe.status = null;
      stripe.statusError = null;
      stripe.refetchStatus.mockClear();
    });

    const initiate = (view: ReturnType<typeof wrap>) => {
      fireEvent.change(view.getByPlaceholderText('Enter invoice ID'), {
        target: { value: 'inv-1' },
      });
      fireEvent.change(view.getByPlaceholderText('e.g. 5000'), {
        target: { value: '5000' },
      });
      fireEvent.click(view.getByText('Pay with Stripe'));
    };

    it('opens the secure card form with the clientSecret it was given', () => {
      const view = wrap(<StripePaymentsManager />);
      initiate(view);
      expect(view.getByTestId('stripe-provider')).toBeTruthy();
      expect(view.getByTestId('stripe-card-form')).toBeTruthy();
    });

    it('tracks status by OUR payments row id, not the pi_ intent id', () => {
      const view = wrap(<StripePaymentsManager />);
      initiate(view);
      // A `pi_…` id would 400 against GET /finance/payments/:id (ParseUUIDPipe).
      expect(document.body.textContent).toContain('pay-uuid');
      expect(document.body.textContent).not.toContain('pi_test_1');
    });

    it('shows the payment currency instead of a hard-coded KES', () => {
      stripe.status = { id: 'pay-uuid-1', status: 'pending', amount: 5000, currency: 'NGN' };
      const { getByTestId } = wrap(<StripePaymentsManager />);
      expect(getByTestId('payment-currency').textContent).toBe('NGN');
    });

    it('shows an em dash rather than a currency it has not been told', () => {
      stripe.status = null;
      const { getByTestId } = wrap(<StripePaymentsManager />);
      expect(getByTestId('payment-currency').textContent).toBe('\u2014');
    });

    it('surfaces a status outage and prevents a duplicate charge', () => {
      stripe.statusError = new Error('status unavailable');
      const view = wrap(<StripePaymentsManager />);
      initiate(view);

      expect(view.getByText('Payment status unavailable')).toBeTruthy();
      expect(view.queryByText('Pay with Stripe')).toBeNull();
      fireEvent.click(view.getByText('Retry status'));
      expect(stripe.refetchStatus).toHaveBeenCalledTimes(1);
    });
  });
});
