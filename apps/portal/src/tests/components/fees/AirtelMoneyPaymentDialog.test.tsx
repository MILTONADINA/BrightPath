import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { TestMemoryRouter as MemoryRouter } from '@/tests/helpers/TestMemoryRouter';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn() };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, user: { id: 'u1' } }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

vi.mock('@/hooks/useAirtelMoney', () => ({
  useInitiateAirtelPayment: () => ({
    mutateAsync: vi.fn().mockResolvedValue({ paymentId: 'airtel-pay-1' }),
    isPending: false,
  }),
  useAirtelPaymentStatus: () => ({
    data: null,
    isLoading: false,
    error: null,
  }),
}));

vi.mock('@/lib/utils', () => ({
  formatCurrency: (amount: number, currency: string) => `${currency} ${amount}`,
  cn: (...args: string[]) => args.filter(Boolean).join(' '),
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children }: any) => <div>{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <h2>{children}</h2>,
  DialogDescription: ({ children }: any) => <p>{children}</p>,
  DialogFooter: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, variant }: any) => (
    <button onClick={onClick} disabled={disabled} data-variant={variant}>{children}</button>
  ),
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ value, onChange, placeholder, disabled, id }: any) => (
    <input id={id} value={value} onChange={onChange} placeholder={placeholder} disabled={disabled} />
  ),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor }: any) => <label htmlFor={htmlFor}>{children}</label>,
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, variant }: any) => <div role="alert" data-variant={variant}>{children}</div>,
  AlertDescription: ({ children }: any) => <span>{children}</span>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, variant }: any) => <span data-variant={variant}>{children}</span>,
}));

vi.mock('@mui/material', () => ({
  Box: ({ children, component, ...props }: any) => {
    const Tag = component || 'div';
    return <Tag {...props}>{children}</Tag>;
  },
  CircularProgress: () => <span data-testid="circular-progress" />,
}));

vi.mock('@mui/icons-material/Cancel', () => ({ default: () => <span data-testid="cancel-icon" /> }));
vi.mock('@mui/icons-material/CheckCircle', () => ({ default: () => <span data-testid="check-circle-icon" /> }));
vi.mock('@mui/icons-material/Error', () => ({ default: () => <span data-testid="error-icon" /> }));
vi.mock('@mui/icons-material/Info', () => ({ default: () => <span data-testid="info-icon" /> }));
vi.mock('@mui/material/CircularProgress', () => ({ default: () => <span data-testid="circular-progress" /> }));

import { AirtelMoneyPaymentDialog } from '@/components/fees/AirtelMoneyPaymentDialog';
import type { Invoice } from '@/types/common';

const makeQc = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });

const defaultInvoice: Invoice = {
  id: 'inv-1',
  invoice_number: 'INV-1',
  student_id: 'student-1',
  term_id: 'term-1',
  total_amount: '10000',
  paid_amount: '0',
  status: 'pending',
  due_date: '2026-06-01',
  created_at: '2026-01-01',
  updated_at: '2026-01-01',
  created_by: 'user-1',
  notes: null,
  last_reminder_sent_at: null,
  reminder_count: 0,
  currency: 'UGX',
};

const defaultProps = {
  open: true,
  onOpenChange: vi.fn(),
  invoice: defaultInvoice,
  balance: '10000',
};

const wrap = (ui: React.ReactElement) =>
  render(
    <QueryClientProvider client={makeQc()}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );

describe('AirtelMoneyPaymentDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders without crashing when open', () => {
    const { container } = wrap(<AirtelMoneyPaymentDialog {...defaultProps} />);
    expect(container).toBeTruthy();
  });

  it('shows the dialog title', () => {
    wrap(<AirtelMoneyPaymentDialog {...defaultProps} />);
    expect(screen.getByText('Airtel Money Payment')).toBeInTheDocument();
  });

  it('shows phone number input', () => {
    wrap(<AirtelMoneyPaymentDialog {...defaultProps} />);
    expect(screen.getByPlaceholderText('0712345678 or 256712345678')).toBeInTheDocument();
  });

  it('shows Send Payment Request button', () => {
    wrap(<AirtelMoneyPaymentDialog {...defaultProps} />);
    expect(screen.getByText('Send Payment Request')).toBeInTheDocument();
  });

  it('shows Cancel button', () => {
    wrap(<AirtelMoneyPaymentDialog {...defaultProps} />);
    expect(screen.getByText('Cancel')).toBeInTheDocument();
  });

  it('does not render when closed', () => {
    wrap(<AirtelMoneyPaymentDialog {...defaultProps} open={false} />);
    expect(screen.queryByTestId('dialog')).not.toBeInTheDocument();
  });

  it('calls onOpenChange when Cancel is clicked', () => {
    const onOpenChange = vi.fn();
    wrap(<AirtelMoneyPaymentDialog {...defaultProps} onOpenChange={onOpenChange} />);
    fireEvent.click(screen.getByText('Cancel'));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('shows amount to pay info', () => {
    wrap(<AirtelMoneyPaymentDialog {...defaultProps} />);
    expect(screen.getByText(/Amount to pay:/)).toBeInTheDocument();
  });

  it('shows Airtel Money info alert', () => {
    wrap(<AirtelMoneyPaymentDialog {...defaultProps} />);
    expect(screen.getByText(/registered with Airtel Money/)).toBeInTheDocument();
  });

  it('shows error when phone is empty (button disabled, no error shown)', () => {
    wrap(<AirtelMoneyPaymentDialog {...defaultProps} />);
    const submitBtn = screen.getByText('Send Payment Request');
    // Button is disabled when phone is empty so no error is triggered
    expect(submitBtn).toBeDisabled();
  });

  it('shows error when phone number format is invalid', async () => {
    wrap(<AirtelMoneyPaymentDialog {...defaultProps} />);
    const phoneInput = screen.getByPlaceholderText('0712345678 or 256712345678');
    fireEvent.change(phoneInput, { target: { value: '0123' } });
    const submitBtn = screen.getByText('Send Payment Request');
    fireEvent.click(submitBtn);
    await screen.findByText(/valid phone number/);
    expect(screen.getByText(/valid phone number/)).toBeInTheDocument();
  });

  it('Send Payment Request button is disabled when phone is empty', () => {
    wrap(<AirtelMoneyPaymentDialog {...defaultProps} />);
    const btn = screen.getByText('Send Payment Request');
    expect(btn).toBeDisabled();
  });

  it('Send Payment Request button is enabled when phone has value', () => {
    wrap(<AirtelMoneyPaymentDialog {...defaultProps} />);
    const phoneInput = screen.getByPlaceholderText('0712345678 or 256712345678');
    fireEvent.change(phoneInput, { target: { value: '0712345678' } });
    const btn = screen.getByText('Send Payment Request');
    expect(btn).not.toBeDisabled();
  });

  it('offers an exact sub-unit balance in a two-decimal currency', () => {
    wrap(
      <AirtelMoneyPaymentDialog
        {...defaultProps}
        balance="0.50"
        invoice={{ ...defaultInvoice, currency: 'GHS' }}
      />
    );
    fireEvent.change(screen.getByPlaceholderText('0712345678 or 233712345678'), {
      target: { value: '0712345678' },
    });
    expect(screen.getByText('Send Payment Request')).not.toBeDisabled();
  });

  it('explains and disables a fractional whole-unit mobile-money balance', () => {
    wrap(
      <AirtelMoneyPaymentDialog
        {...defaultProps}
        balance="0.50"
        invoice={{ ...defaultInvoice, currency: 'KES' }}
      />
    );
    expect(screen.getByText(/accepts only whole KES units/)).toBeInTheDocument();
    expect(screen.getByText(/Choose bank transfer/)).toBeInTheDocument();
    expect(screen.getByText('Send Payment Request')).toBeDisabled();
  });

  it('shows the balance formatted with currency', () => {
    wrap(<AirtelMoneyPaymentDialog {...defaultProps} />);
    expect(screen.getByText('UGX 10000.00')).toBeInTheDocument();
  });

  it('renders a non-UGX invoice in its own currency', () => {
    wrap(
      <AirtelMoneyPaymentDialog
        {...defaultProps}
        invoice={{ ...defaultInvoice, currency: 'ZMW' }}
      />
    );
    expect(screen.getByText('ZMW 10000.00')).toBeInTheDocument();
    expect(screen.queryByText('UGX 10000.00')).not.toBeInTheDocument();
  });

  it('derives the dialing prefix from the invoice currency (Zambia, not Uganda)', () => {
    wrap(
      <AirtelMoneyPaymentDialog
        {...defaultProps}
        invoice={{ ...defaultInvoice, currency: 'ZMW' }}
      />
    );
    // Zambia -> 260, so the example placeholder must NOT advertise 256.
    expect(screen.getByPlaceholderText('0712345678 or 260712345678')).toBeInTheDocument();
    expect(screen.queryByPlaceholderText('0712345678 or 256712345678')).not.toBeInTheDocument();
  });
});
