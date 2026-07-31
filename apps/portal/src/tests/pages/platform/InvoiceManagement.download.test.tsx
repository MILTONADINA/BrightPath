import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const downloadSubscriptionInvoicePdf = vi.fn();
const resendSubscriptionInvoice = vi.fn();

vi.mock('@/lib/api/financial', () => ({
  downloadSubscriptionInvoicePdf: (...args: unknown[]) =>
    downloadSubscriptionInvoicePdf(...args),
  resendSubscriptionInvoice: (...args: unknown[]) =>
    resendSubscriptionInvoice(...args),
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
    data: invoiceState.invoices,
    isLoading: false,
    error: null,
  }),
  useSubscriptionBilling: () => ({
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
    downloadSubscriptionInvoicePdf.mockReset();
    resendSubscriptionInvoice.mockReset();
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

    expect(getByText('KES 2,000 · USD 1,000')).toBeInTheDocument();
    expect(queryByText('KES 3K')).not.toBeInTheDocument();
  });

  it('calls the subscription-invoice PDF endpoint when Download is clicked', async () => {
    downloadSubscriptionInvoicePdf.mockResolvedValue('data:application/pdf;base64,AAA');
    const clickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => {});

    const { getByLabelText } = wrap();
    fireEvent.click(getByLabelText('Download invoice SUB-0001'));

    await waitFor(() => {
      expect(downloadSubscriptionInvoicePdf).toHaveBeenCalledWith('inv-uuid-1');
    });
    clickSpy.mockRestore();
  });

  it('shows a destructive toast when the download fails', async () => {
    downloadSubscriptionInvoicePdf.mockRejectedValue(new Error('boom'));

    const { getByLabelText } = wrap();
    fireEvent.click(getByLabelText('Download invoice SUB-0001'));

    await waitFor(() => {
      expect(toast).toHaveBeenCalledWith(
        expect.objectContaining({ variant: 'destructive' }),
      );
    });
  });

  it('calls the resend endpoint and confirms only on a real send', async () => {
    resendSubscriptionInvoice.mockResolvedValue({ sent: true });

    const { getByLabelText } = wrap();
    fireEvent.click(getByLabelText('Resend invoice SUB-0001'));

    await waitFor(() => {
      expect(resendSubscriptionInvoice).toHaveBeenCalledWith('inv-uuid-1');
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
    resendSubscriptionInvoice.mockResolvedValue({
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
    resendSubscriptionInvoice.mockRejectedValue(new Error('boom'));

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
