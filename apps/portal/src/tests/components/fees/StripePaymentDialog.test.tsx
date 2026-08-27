/**
 * Tests for StripePaymentDialog component
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider as MuiThemeProvider } from '@mui/material/styles';
import { lightTheme } from '@/theme/muiTheme';

const mockMutateAsync = vi.fn();

vi.mock('@/hooks/useStripe', () => ({
  useInitiateStripePayment: () => ({
    mutateAsync: mockMutateAsync,
    isPending: false,
  }),
}));

vi.mock('@/components/payments/StripeProvider', () => ({
  StripeProvider: ({ children, clientSecret, publishableKey }: {
    children: React.ReactNode;
    clientSecret: string;
    publishableKey: string;
  }) => (
    <div
      data-testid="stripe-elements-provider"
      data-client-secret={clientSecret}
      data-publishable-key={publishableKey}
    >
      {children}
    </div>
  ),
}));

vi.mock('@/components/payments/StripeCardForm', () => ({
  StripeCardForm: ({ amount, currency, onSuccess }: {
    amount: number;
    currency: string;
    onSuccess: () => void;
  }) => (
    <button
      data-testid="stripe-card-form"
      data-currency={currency}
      onClick={onSuccess}
    >
      Confirm {amount}
    </button>
  ),
}));

const mockToast = vi.fn();
vi.mock('@/hooks/useToast', () => ({
  useToast: () => ({ toast: mockToast }),
}));

// This mock used to be `(amount) => `KES ${amount}`` — it DROPPED the unit
// argument, so every "KES 50,000" assertion below passed no matter what the
// component asked for. A stub must honour the signature of what it replaces.
vi.mock('@/lib/utils', () => ({
  formatCurrency: (amount: unknown, currency = 'KES') => {
    const [whole, fraction = ''] = String(amount).split('.');
    const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    const significantFraction = fraction.replace(/0+$/, '');
    return `${currency} ${grouped}${significantFraction ? `.${significantFraction}` : ''}`;
  },
  cn: (...args: unknown[]) => args.filter(Boolean).join(' '),
}));

import { StripePaymentDialog } from '@/components/fees/StripePaymentDialog';
import type { Invoice } from '@/types/common';

describe('StripePaymentDialog', () => {
  let queryClient: QueryClient;
  const mockOnOpenChange = vi.fn();
  const mockInvoice: Invoice = {
    id: 'inv-123',
    invoice_number: 'INV-001',
    student_id: 'student-1',
    term_id: 'term-1',
    total_amount: '50000.00',
    paid_amount: '0.00',
    currency: 'KES',
    status: 'pending',
    due_date: '2026-03-01',
    created_at: '2026-01-01',
    updated_at: '2026-01-01',
    created_by: null,
    notes: null,
    last_reminder_sent_at: null,
    reminder_count: 0,
  };

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
  });

  afterEach(() => {
    cleanup();
    queryClient.clear();
  });

  const renderDialog = (props = {}) => {
    return render(
      React.createElement(
        MuiThemeProvider,
        { theme: lightTheme },
        React.createElement(
          QueryClientProvider,
          { client: queryClient },
          React.createElement(StripePaymentDialog, {
            open: true,
            onOpenChange: mockOnOpenChange,
            invoice: mockInvoice,
            balance: '50000.00',
            ...props,
          }),
        ),
      ),
    );
  };

  it('renders dialog with title', () => {
    renderDialog();
    expect(screen.getByText(/Card Payment/)).toBeTruthy();
  });

  it('shows amount to pay', () => {
    renderDialog();
    expect(screen.getByText('KES 50,000')).toBeTruthy();
  });

  it('shows payment description', () => {
    renderDialog();
    expect(screen.getByText(/Pay KES 50,000 using a credit or debit card/)).toBeTruthy();
  });

  it('shows Stripe security notice', () => {
    renderDialog();
    expect(screen.getByText(/collected and confirmed directly by Stripe/)).toBeTruthy();
  });

  it('renders Pay with Card button', () => {
    renderDialog();
    expect(screen.getByText('Pay with Card')).toBeTruthy();
  });

  it('renders Cancel button', () => {
    renderDialog();
    expect(screen.getByText('Cancel')).toBeTruthy();
  });

  it('calls onOpenChange(false) when cancel is clicked', () => {
    renderDialog();
    fireEvent.click(screen.getByText('Cancel'));
    expect(mockOnOpenChange).toHaveBeenCalledWith(false);
  });

  it('calls mutateAsync on Pay with Card click', async () => {
    mockMutateAsync.mockResolvedValue({
      clientSecret: 'secret_123',
      paymentIntentId: 'pi_123',
      publishableKey: 'pk_test_tenant',
    });
    renderDialog();
    fireEvent.click(screen.getByText('Pay with Card'));
    await waitFor(() => {
      expect(mockMutateAsync).toHaveBeenCalledWith({
        invoiceId: 'inv-123',
        // INV-MONEY-002: StripeIntentDto.amount is an exact decimal string.
        amount: '50000.00',
      });
    });
  });

  it('offers an exact positive sub-unit card amount', async () => {
    mockMutateAsync.mockResolvedValue({
      clientSecret: 'secret_subunit',
      paymentIntentId: 'pi_subunit',
      publishableKey: 'pk_test_tenant',
    });
    renderDialog({ balance: '0.50' });
    const payButton = screen.getByText('Pay with Card');
    expect(payButton).not.toBeDisabled();
    fireEvent.click(payButton);
    await waitFor(() => {
      expect(mockMutateAsync).toHaveBeenCalledWith({
        invoiceId: 'inv-123',
        amount: '0.50',
      });
    });
  });

  it('does not offer a fractional card amount in a whole-unit provider currency', () => {
    renderDialog({
      balance: '0.50',
      invoice: { ...mockInvoice, currency: 'UGX' },
    });
    expect(screen.getByText(/accepts only whole UGX units/)).toBeTruthy();
    expect(screen.getByText('Pay with Card')).toBeDisabled();
  });

  it('presents the tenant-matched Stripe form and completes its confirmation path', async () => {
    mockMutateAsync.mockResolvedValue({
      success: true,
      clientSecret: 'secret_beyond_intent_creation',
      paymentIntentId: 'pi_beyond_intent_creation',
      publishableKey: 'pk_test_same_tenant',
    });
    renderDialog();

    fireEvent.click(screen.getByText('Pay with Card'));

    const provider = await screen.findByTestId('stripe-elements-provider');
    expect(provider.getAttribute('data-client-secret')).toBe('secret_beyond_intent_creation');
    expect(provider.getAttribute('data-publishable-key')).toBe('pk_test_same_tenant');
    expect(screen.getByTestId('stripe-card-form')).toBeTruthy();

    fireEvent.click(screen.getByTestId('stripe-card-form'));
    expect(mockToast).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Payment Confirmed' }),
    );
    expect(mockOnOpenChange).toHaveBeenCalledWith(false);
  });

  it('shows error message when payment fails', async () => {
    mockMutateAsync.mockRejectedValue(new Error('Payment declined'));
    renderDialog();
    fireEvent.click(screen.getByText('Pay with Card'));
    await waitFor(() => {
      expect(screen.getByText('Payment declined')).toBeTruthy();
    });
  });

  it('does not expose a dead card path when the matching publishable key is absent', async () => {
    mockMutateAsync.mockResolvedValue({
      success: true,
      clientSecret: 'secret_without_key',
      paymentIntentId: 'pi_without_key',
    });
    renderDialog();
    fireEvent.click(screen.getByText('Pay with Card'));
    await waitFor(() => {
      expect(screen.getByText('Failed to open the secure card form')).toBeTruthy();
    });
    expect(screen.queryByTestId('stripe-card-form')).toBeNull();
  });

  it('does not render when open is false', () => {
    renderDialog({ open: false });
    expect(screen.queryByText(/Card Payment/)).toBeNull();
  });

  it('shows amount label', () => {
    renderDialog();
    expect(screen.getByText('Amount to pay:')).toBeTruthy();
  });

  it('renders with custom balance', () => {
    renderDialog({ balance: '25000.00' });
    expect(screen.getByText('KES 25,000')).toBeTruthy();
  });

  it('has data-testid on content', () => {
    renderDialog();
    expect(screen.getByTestId('stripe-payment-dialog')).toBeTruthy();
  });

  /**
   * `invoices.currency` is `VARCHAR(3) DEFAULT 'KES'`, and the backend raises
   * the PaymentIntent in it (finance-gateway-stripe.service:
   * `currency: ctx.currency`). This dialog labelled the balance with
   * formatCurrency's KES default on all three of its amount lines, and handed
   * the card form no unit at all.
   */
  it("REGRESSION: labels the balance in the INVOICE's currency", () => {
    renderDialog({ invoice: { ...mockInvoice, currency: 'NGN' } });
    expect(screen.getByText('NGN 50,000')).toBeTruthy();
    expect(
      screen.getByText(/Pay NGN 50,000 using a credit or debit card/),
    ).toBeTruthy();
    expect(screen.queryByText('KES 50,000')).toBeNull();
  });

  it('REGRESSION: hands the card form the unit the SERVER raised the intent in', async () => {
    mockMutateAsync.mockResolvedValue({
      clientSecret: 'secret_ugx',
      paymentIntentId: 'pi_ugx',
      publishableKey: 'pk_test_ugx',
      currency: 'UGX',
    });
    renderDialog({ invoice: { ...mockInvoice, currency: 'NGN' } });
    fireEvent.click(screen.getByText('Pay with Card'));

    const form = await screen.findByTestId('stripe-card-form');
    // The server's answer wins over the row we read locally: the charge is
    // whatever Stripe was actually asked for.
    expect(form.getAttribute('data-currency')).toBe('UGX');
  });

  it('falls back to the invoice row when an older backend omits the unit', async () => {
    mockMutateAsync.mockResolvedValue({
      clientSecret: 'secret_no_currency',
      paymentIntentId: 'pi_no_currency',
      publishableKey: 'pk_test_no_currency',
    });
    renderDialog({ invoice: { ...mockInvoice, currency: 'GHS' } });
    fireEvent.click(screen.getByText('Pay with Card'));

    const form = await screen.findByTestId('stripe-card-form');
    expect(form.getAttribute('data-currency')).toBe('GHS');
  });

  it('treats a legacy NULL currency as the pre-multi-currency KES default', async () => {
    mockMutateAsync.mockResolvedValue({
      clientSecret: 'secret_legacy',
      paymentIntentId: 'pi_legacy',
      publishableKey: 'pk_test_legacy',
    });
    renderDialog({ invoice: { ...mockInvoice, currency: null } });
    expect(screen.getByText('KES 50,000')).toBeTruthy();
    fireEvent.click(screen.getByText('Pay with Card'));
    const form = await screen.findByTestId('stripe-card-form');
    expect(form.getAttribute('data-currency')).toBe('KES');
  });
});
