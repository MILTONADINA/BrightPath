/**
 * Tests for MpesaPaymentDialog component
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup, act } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider as MuiThemeProvider } from '@mui/material/styles';
import { lightTheme } from '@/theme/muiTheme';

// Mock hooks
const mockMutateAsync = vi.fn();
// Controllable payment-status result so individual tests can drive the
// timeout / completion effects.
let mockPaymentStatus: { data: unknown; isLoading: boolean } = {
  data: null,
  isLoading: false,
};
vi.mock('@/hooks/useMpesa', () => ({
  useInitiateMpesaPayment: () => ({
    mutateAsync: mockMutateAsync,
    isPending: false,
  }),
  usePaymentStatus: () => mockPaymentStatus,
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
    currency: 'KES',
    items: [],
  };

  const defaultProps = {
    open: true,
    onOpenChange: vi.fn(),
    invoice: defaultInvoice,
    balance: '3000',
  };

  beforeEach(() => {
    vi.clearAllMocks();
    mockPaymentStatus = { data: null, isLoading: false };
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

  it('does not offer M-Pesa for a sub-unit-only balance and names a fallback', () => {
    renderDialog({ balance: '0.50' });
    expect(screen.getByText(/M-Pesa requires at least KES 1/)).toBeInTheDocument();
    expect(screen.getByText(/Choose bank transfer/)).toBeInTheDocument();
    expect(screen.getByTestId('send-mpesa-prompt-button')).toBeDisabled();
  });

  it('offers the whole-KES portion of a KES 1.50 balance', () => {
    renderDialog({ balance: '1.50' });
    expect(screen.getByTestId('amount-input')).toHaveValue(1);
    expect(screen.getByTestId('send-mpesa-prompt-button')).not.toBeDisabled();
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

  it('should fire the 30s payment timeout exactly once when status never resolves', async () => {
    // Regression guard: previously the timeout effect listed its own
    // timeout id in the dependency array, so every render re-armed the timer
    // and it never fired. The timer must arm once and fire after 30s.
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      mockMutateAsync.mockResolvedValueOnce({ paymentId: 'pay-timeout' });
      renderDialog();
      const phoneInput = screen.getByTestId('phone-number-input');
      fireEvent.change(phoneInput, { target: { value: '0712345678' } });
      const sendButton = screen.getByTestId('send-mpesa-prompt-button');

      await act(async () => {
        fireEvent.click(sendButton);
        // Flush the mutateAsync microtask so lastPaymentId is set.
        await Promise.resolve();
        await Promise.resolve();
      });

      // Status display is shown; no timeout error yet before 30s elapses.
      expect(screen.getByTestId('mpesa-status')).toBeInTheDocument();
      expect(screen.queryByText('PAYMENT_TIMEOUT')).not.toBeInTheDocument();

      // Advance just under 30s — still no timeout.
      act(() => {
        vi.advanceTimersByTime(29000);
      });
      expect(screen.queryByText('PAYMENT_TIMEOUT')).not.toBeInTheDocument();

      // Cross the 30s boundary — timeout fires exactly once.
      act(() => {
        vi.advanceTimersByTime(1500);
      });
      expect(screen.getByText('PAYMENT_TIMEOUT')).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it('should not render dialog content when closed', () => {
    renderDialog({ open: false });
    expect(screen.queryByTestId('mpesa-payment-dialog')).not.toBeInTheDocument();
  });
});
