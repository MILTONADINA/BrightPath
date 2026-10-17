import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  invoiceState: {
    data: undefined as unknown,
    isLoading: false,
    isError: false,
    error: null as unknown,
    refetch: vi.fn(),
  },
}));

vi.mock('react-router-dom', () => ({
  useNavigate: () => vi.fn(),
  useParams: () => ({ invoiceId: 'invoice-r101' }),
}));
vi.mock('@/hooks/useFees', () => ({
  useInvoice: () => mocks.invoiceState,
  usePayments: () => ({ data: [] }),
}));
vi.mock('@/components/DashboardLayout', () => ({
  DashboardLayout: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
}));
vi.mock('@/components/ui/button', () => ({
  Button: ({
    children,
    ...props
  }: React.ButtonHTMLAttributes<HTMLButtonElement>) => (
    <button {...props}>{children}</button>
  ),
}));
vi.mock('@/components/fees/RecordPaymentDialog', () => ({
  RecordPaymentDialog: () => null,
}));
vi.mock('@/components/fees/MpesaPaymentDialog', () => ({
  MpesaPaymentDialog: () => null,
}));
vi.mock('@/components/fees/VoidInvoiceDialog', () => ({
  VoidInvoiceDialog: () => null,
}));
vi.mock('@/components/fees/SendInvoiceReminder', () => ({
  SendInvoiceReminder: () => null,
}));
vi.mock('@/components/fees/PaymentHistoryCard', () => ({
  PaymentHistoryCard: () => null,
}));
vi.mock('@/lib/api/financial/invoices', () => ({
  generateInvoicePDFViaEdge: vi.fn(),
}));
vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: vi.fn() }) }));

import InvoiceDetail from '@/pages/InvoiceDetail';

describe('InvoiceDetail error versus not-found rendering', () => {
  beforeEach(() => {
    mocks.invoiceState.data = undefined;
    mocks.invoiceState.isLoading = false;
    mocks.invoiceState.isError = false;
    mocks.invoiceState.error = null;
    mocks.invoiceState.refetch.mockClear();
  });

  it('renders a retryable tagged outage, never Invoice not found', () => {
    mocks.invoiceState.isError = true;
    mocks.invoiceState.error = Object.assign(
      new Error('invoice transport unavailable R101'),
      { response: { status: 503 } },
    );

    render(<InvoiceDetail />);

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Unable to load invoice',
    );
    expect(screen.getByRole('alert')).toHaveTextContent(
      'invoice transport unavailable R101',
    );
    expect(screen.queryByText('Invoice not found')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(mocks.invoiceState.refetch).toHaveBeenCalledTimes(1);
  });

  it('preserves a true 404 as Invoice not found', () => {
    mocks.invoiceState.isError = true;
    mocks.invoiceState.error = Object.assign(new Error('request failed'), {
      response: { status: 404 },
    });

    render(<InvoiceDetail />);

    expect(screen.getByText('Invoice not found')).toBeInTheDocument();
    expect(
      screen.queryByText('Unable to load invoice'),
    ).not.toBeInTheDocument();
  });
});
