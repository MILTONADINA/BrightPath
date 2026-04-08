/**
 * Tests for StripePaymentDialog component
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor, act } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider as MuiThemeProvider } from '@mui/material/styles';
import { lightTheme } from '@/theme/muiTheme';

// Mock hooks
const mockMutateAsync = vi.fn();
let mockPaymentStatus: { status: string; transaction_ref?: string; amount?: number } | null = null;
let mockIsCheckingStatus = false;

vi.mock('@/hooks/useStripe', () => ({
  useInitiateStripePayment: () => ({
    mutateAsync: mockMutateAsync,
    isPending: false,
  }),
  useStripePaymentStatus: () => ({
    data: mockPaymentStatus,
    isLoading: mockIsCheckingStatus,
  }),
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
    mockPaymentStatus = null;
    mockIsCheckingStatus = false;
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
    expect(screen.getByText(/processed securely through Stripe/)).toBeTruthy();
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
      paymentId: 'pay-123',
      clientSecret: 'secret_123',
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

  it('shows error message when payment fails', async () => {
    mockMutateAsync.mockRejectedValue(new Error('Payment declined'));
    renderDialog();
    fireEvent.click(screen.getByText('Pay with Card'));
    await waitFor(() => {
      expect(screen.getByText('Payment declined')).toBeTruthy();
    });
  });

  it('shows error when mutation returns success=false', async () => {
    mockMutateAsync.mockResolvedValue({
      success: false,
      error: 'Card expired',
    });
    renderDialog();
    fireEvent.click(screen.getByText('Pay with Card'));
    await waitFor(() => {
      expect(screen.getByText('Card expired')).toBeTruthy();
    });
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
