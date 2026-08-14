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
  StripeCardForm: ({ amount, onSuccess }: {
    amount: number;
    onSuccess: () => void;
  }) => (
    <button data-testid="stripe-card-form" onClick={onSuccess}>
      Confirm {amount}
    </button>
  ),
}));

const mockToast = vi.fn();
vi.mock('@/hooks/useToast', () => ({
  useToast: () => ({ toast: mockToast }),
}));

vi.mock('@/lib/utils', () => ({
  formatCurrency: (amount: number) => `KES ${amount.toLocaleString()}`,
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
    amount: 50000,
    status: 'pending',
    due_date: '2026-03-01',
    created_at: '2026-01-01',
  } as Invoice;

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
            balance: 50000,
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
        amount: 50000,
      });
    });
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
    renderDialog({ balance: 25000 });
    expect(screen.getByText('KES 25,000')).toBeTruthy();
  });

  it('has data-testid on content', () => {
    renderDialog();
    expect(screen.getByTestId('stripe-payment-dialog')).toBeTruthy();
  });
});
