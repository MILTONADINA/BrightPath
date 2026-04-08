/**
 * Tests for MpesaPaymentDialog component
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider as MuiThemeProvider } from '@mui/material/styles';
import { lightTheme } from '@/theme/muiTheme';

// Mock hooks
const mockMutateAsync = vi.fn();
vi.mock('@/hooks/useMpesa', () => ({
  useInitiateMpesaPayment: () => ({
    mutateAsync: mockMutateAsync,
    isPending: false,
  }),
  usePaymentStatus: () => ({
    data: null,
    isLoading: false,
  }),
}));

vi.mock('@/hooks/useToast', () => ({
  useToast: () => ({
    toast: vi.fn(),
  }),
}));

vi.mock('@/components/fees/MpesaPaymentStatus', () => ({
  MpesaPaymentStatusDisplay: ({ lastPaymentId }: { lastPaymentId: string }) => (
    React.createElement('div', { 'data-testid': 'mpesa-status' }, `Status for ${lastPaymentId}`)
  ),
}));

vi.mock('@/components/error/ErrorDisplay', () => ({
  ErrorDisplay: ({ error }: { error: unknown }) => (
    React.createElement('div', { 'data-testid': 'error-display' },
      error instanceof Error ? error.message : String(error)
    )
  ),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { error: vi.fn(), warn: vi.fn(), log: vi.fn() },
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, fallback?: string) => fallback || key,
    i18n: { language: 'en' },
  }),
}));

import { MpesaPaymentDialog } from '@/components/fees/MpesaPaymentDialog';

describe('MpesaPaymentDialog', () => {
  let queryClient: QueryClient;

  const defaultInvoice = {
    id: 'inv-1',
    student_id: 'student1',
    term_id: 'term1',
    total_amount: 5000,
    amount_paid: 2000,
    status: 'pending' as const,
    due_date: '2026-05-01',
    created_at: '2026-01-01',
    items: [],
  };

  const defaultProps = {
    open: true,
    onOpenChange: vi.fn(),
    invoice: defaultInvoice,
    balance: 3000,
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
          React.createElement(MpesaPaymentDialog, { ...defaultProps, ...props })
        )
      )
    );
  };

  it('should render the dialog when open', () => {
    renderDialog();
    expect(screen.getByTestId('mpesa-payment-dialog')).toBeInTheDocument();
  });

  it('should display phone number input', () => {
    renderDialog();
    expect(screen.getByTestId('phone-number-input')).toBeInTheDocument();
  });

  it('should display amount input with balance prefilled', () => {
    renderDialog();
    const amountInput = screen.getByTestId('amount-input') as HTMLInputElement;
    expect(amountInput.value).toBe('3000');
  });

  it('should display send button', () => {
    renderDialog();
    expect(screen.getByTestId('send-mpesa-prompt-button')).toBeInTheDocument();
  });

  it('should validate phone number on submit', async () => {
    renderDialog();
    const sendButton = screen.getByTestId('send-mpesa-prompt-button');
    fireEvent.click(sendButton);
    // Should show error for empty phone
    await waitFor(() => {
      expect(screen.getByTestId('error-display')).toBeInTheDocument();
    });
  });

  it('should validate short phone number', async () => {
    renderDialog();
    const phoneInput = screen.getByTestId('phone-number-input');
    fireEvent.change(phoneInput, { target: { value: '0712' } });
    const sendButton = screen.getByTestId('send-mpesa-prompt-button');
    fireEvent.click(sendButton);
    await waitFor(() => {
      expect(screen.getByTestId('error-display')).toBeInTheDocument();
    });
  });

  it('should validate zero amount', async () => {
    renderDialog();
    const phoneInput = screen.getByTestId('phone-number-input');
    fireEvent.change(phoneInput, { target: { value: '0712345678' } });
    const amountInput = screen.getByTestId('amount-input');
    fireEvent.change(amountInput, { target: { value: '0' } });
    const sendButton = screen.getByTestId('send-mpesa-prompt-button');
    fireEvent.click(sendButton);
    await waitFor(() => {
      expect(screen.getByTestId('error-display')).toBeInTheDocument();
    });
  });

  it('should call mutateAsync with formatted phone number starting with 0', async () => {
    mockMutateAsync.mockResolvedValueOnce({ paymentId: 'pay-1' });
    renderDialog();
    const phoneInput = screen.getByTestId('phone-number-input');
    fireEvent.change(phoneInput, { target: { value: '0712345678' } });
    const sendButton = screen.getByTestId('send-mpesa-prompt-button');
    fireEvent.click(sendButton);
    await waitFor(() => {
      expect(mockMutateAsync).toHaveBeenCalledWith({
        invoiceId: 'inv-1',
        phoneNumber: '254712345678',
        amount: 3000,
      });
    });
  });

  it('should call mutateAsync with phone already starting with 254', async () => {
    mockMutateAsync.mockResolvedValueOnce({ paymentId: 'pay-2' });
    renderDialog();
    const phoneInput = screen.getByTestId('phone-number-input');
    fireEvent.change(phoneInput, { target: { value: '254712345678' } });
    const sendButton = screen.getByTestId('send-mpesa-prompt-button');
    fireEvent.click(sendButton);
    await waitFor(() => {
      expect(mockMutateAsync).toHaveBeenCalledWith(
        expect.objectContaining({ phoneNumber: '254712345678' })
      );
    });
  });

  it('should prefix 254 to phone without 0 or 254 prefix', async () => {
    mockMutateAsync.mockResolvedValueOnce({ paymentId: 'pay-3' });
    renderDialog();
    const phoneInput = screen.getByTestId('phone-number-input');
    fireEvent.change(phoneInput, { target: { value: '712345678' } });
    const sendButton = screen.getByTestId('send-mpesa-prompt-button');
    fireEvent.click(sendButton);
    await waitFor(() => {
      expect(mockMutateAsync).toHaveBeenCalledWith(
        expect.objectContaining({ phoneNumber: '254712345678' })
      );
    });
  });

  it('should handle payment error with insufficient funds', async () => {
    mockMutateAsync.mockRejectedValueOnce(new Error('insufficient funds'));
    renderDialog();
    const phoneInput = screen.getByTestId('phone-number-input');
    fireEvent.change(phoneInput, { target: { value: '0712345678' } });
    const sendButton = screen.getByTestId('send-mpesa-prompt-button');
    fireEvent.click(sendButton);
    await waitFor(() => {
      expect(screen.getByTestId('error-display')).toBeInTheDocument();
    });
  });

  it('should not render dialog content when closed', () => {
    renderDialog({ open: false });
    expect(screen.queryByTestId('mpesa-payment-dialog')).not.toBeInTheDocument();
  });
});
