import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const downloadPlatformSubscriptionInvoicePdf = vi.fn();
const resendPlatformSubscriptionInvoice = vi.fn();

vi.mock('@/lib/api/financial', () => ({
  downloadPlatformSubscriptionInvoicePdf: (...args: unknown[]) =>
    downloadPlatformSubscriptionInvoicePdf(...args),
  resendPlatformSubscriptionInvoice: (...args: unknown[]) =>
    resendPlatformSubscriptionInvoice(...args),
}));

const toast = vi.fn();
vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast }) }));

const invoiceState = vi.hoisted(() => ({
  invoices: [] as Array<Record<string, unknown>>,
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' } }),
}));

vi.mock('@/hooks/useSubscriptionBilling', () => ({
  usePlatformInvoices: () => ({
    data: {
      data: invoiceState.invoices,
      meta: { total: invoiceState.invoices.length, page: 1, limit: 100, hasMore: false },
      totals: {
        paid: invoiceState.invoices
          .filter((invoice) => invoice.status === 'paid')
          .map((invoice) => ({ currency: invoice.currency, amount: invoice.amount })),
        pending: [],
        overdue: [],
      },
    },
    isLoading: false,
    error: null,
    updateInvoice: { mutate: vi.fn(), isPending: false },
  }),
}));

vi.mock('@/components/DashboardLayout', () => ({
  DashboardLayout: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

vi.mock('@/pages/platform/InvoiceEditDialog', () => ({
  InvoiceEditDialog: () => <div data-testid="InvoiceEditDialog" />,
}));

import InvoiceManagement from '@/pages/platform/InvoiceManagement';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = () =>
  render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <InvoiceManagement />
      </MemoryRouter>
    </QueryClientProvider>,
  );

describe('InvoiceManagement download button', () => {
  beforeEach(() => {
    downloadPlatformSubscriptionInvoicePdf.mockReset();
    resendPlatformSubscriptionInvoice.mockReset();
    toast.mockReset();
    invoiceState.invoices = [
      {
        id: 'inv-uuid-1',
        tenant_id: 't1',
        tenant_name: 'Acme School',
        invoice_number: 'SUB-0001',
        amount: 5000,
        currency: 'KES',
        status: 'pending',
        due_date: '2026-02-01T00:00:00.000Z',
        paid_date: null,
      },
    ];
  });

  it('keeps collected subscription totals separated by currency', () => {
    invoiceState.invoices = [
      {
        id: 'usd-paid',
        tenant_id: 't1',
        tenant_name: 'USD School',
        invoice_number: 'SUB-USD',
        amount: 1000,
        currency: 'USD',
        status: 'paid',
        due_date: '2026-02-01T00:00:00.000Z',
      },
      {
        id: 'kes-paid',
        tenant_id: 't2',
        tenant_name: 'KES School',
        invoice_number: 'SUB-KES',
        amount: 2000,
        currency: 'KES',
        status: 'paid',
        due_date: '2026-02-01T00:00:00.000Z',
      },
    ];

    const { getByText, queryByText } = wrap();

    expect(getByText('KSh 2,000 · $ 1,000')).toBeInTheDocument();
    expect(queryByText('KES 3K')).not.toBeInTheDocument();
  });

  it('calls the subscription-invoice PDF endpoint when Download is clicked', async () => {
    downloadPlatformSubscriptionInvoicePdf.mockResolvedValue('data:application/pdf;base64,AAA');
    const clickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => {});

    const { getByLabelText } = wrap();
    fireEvent.click(getByLabelText('Download invoice SUB-0001'));

    await waitFor(() => {
      expect(downloadPlatformSubscriptionInvoicePdf).toHaveBeenCalledWith('inv-uuid-1');
    });
    clickSpy.mockRestore();
  });

  it('shows a destructive toast when the download fails', async () => {
    downloadPlatformSubscriptionInvoicePdf.mockRejectedValue(new Error('boom'));

    const { getByLabelText } = wrap();
    fireEvent.click(getByLabelText('Download invoice SUB-0001'));

    await waitFor(() => {
      expect(toast).toHaveBeenCalledWith(
        expect.objectContaining({ variant: 'destructive' }),
      );
    });
  });

  it('calls the resend endpoint and confirms only on a real send', async () => {
    resendPlatformSubscriptionInvoice.mockResolvedValue({ sent: true });

    const { getByLabelText } = wrap();
    fireEvent.click(getByLabelText('Resend invoice SUB-0001'));

    await waitFor(() => {
      expect(resendPlatformSubscriptionInvoice).toHaveBeenCalledWith(
        'inv-uuid-1',
        expect.stringMatching(/^[0-9a-f-]{36}$/),
      );
    });
    await waitFor(() => {
      expect(toast).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Invoice SUB-0001 resent to Acme School',
        }),
      );
    });
  });

  it('does NOT show a success toast when the backend reports no send', async () => {
    resendPlatformSubscriptionInvoice.mockResolvedValue({
      sent: false,
      message: 'Email provider not configured',
    });

    const { getByLabelText } = wrap();
    fireEvent.click(getByLabelText('Resend invoice SUB-0001'));

    await waitFor(() => {
      expect(toast).toHaveBeenCalledWith(
        expect.objectContaining({
          variant: 'destructive',
          description: 'Email provider not configured',
        }),
      );
    });
    expect(toast).not.toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Invoice SUB-0001 resent to Acme School' }),
    );
  });

  it('shows a destructive toast when the resend request throws', async () => {
    resendPlatformSubscriptionInvoice.mockRejectedValue(new Error('boom'));

    const { getByLabelText } = wrap();
    fireEvent.click(getByLabelText('Resend invoice SUB-0001'));

    await waitFor(() => {
      expect(toast).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Failed to resend invoice SUB-0001',
          variant: 'destructive',
        }),
      );
    });
  });
});
