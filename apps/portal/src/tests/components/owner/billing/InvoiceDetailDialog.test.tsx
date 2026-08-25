import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => vi.fn(),
    useParams: () => ({}),
    useSearchParams: () => [new URLSearchParams(), vi.fn()],
    useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }),
  };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User', email: 'owner@example.com' },
    roles: [{ role: 'admin' }],
    hasRole: () => true,
    isLoading: false,
    user: { id: 'u1' },
    tenantId: 't1',
    getCurrentTenantId: () => 't1',
  }),
}));
vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));
vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() },
}));

const emailMutate = vi.fn();

vi.mock('@/hooks/usePDFInvoiceGeneration', async (importOriginal) => {
  const mod = (await importOriginal()) as Record<string, unknown>;
  const mocked: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(mod)) {
    if (typeof val === 'function' && key.startsWith('use')) {
      mocked[key] = () => ({
        generatePDF: { mutate: vi.fn(), isPending: false },
        generateAndEmailPDF: { mutate: emailMutate, isPending: false },
      });
    } else {
      mocked[key] = val;
    }
  }
  return mocked;
});

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => (open ? <div data-testid="dialog">{children}</div> : null),
  DialogContent: ({ children, ...props }: any) => (
    <div data-testid="dialogcontent" {...props}>
      {children}
    </div>
  ),
  DialogHeader: ({ children, ...props }: any) => (
    <div data-testid="dialogheader" {...props}>
      {children}
    </div>
  ),
  DialogTitle: ({ children, ...props }: any) => (
    <div data-testid="dialogtitle" {...props}>
      {children}
    </div>
  ),
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => (
    <button data-testid="button" {...props}>
      {children}
    </button>
  ),
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => (
    <span data-testid="badge" {...props}>
      {children}
    </span>
  ),
}));

vi.mock('@/components/ui/separator', () => ({
  Separator: ({ ...props }: any) => <hr data-testid="separator" {...props} />,
}));

import { InvoiceDetailDialog } from '@/components/owner/billing/InvoiceDetailDialog';
import { BillingInvoice } from '@/types/common';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );

const mockInvoice: BillingInvoice & { currency: string } = {
  id: 'inv1',
  tenant_id: 't1',
  organization_id: 'o1',
  plan_instance_id: 'pi1',
  invoice_number: 'INV-2024-001',
  billing_period_start: '2024-01-01',
  billing_period_end: '2024-01-31',
  total_amount: '15000.00',
  paid_amount: '0.00',
  status: 'pending',
  due_date: '2024-02-15',
  paid_at: null,
  created_at: '2024-01-05T10:00:00Z',
  updated_at: '2024-01-05T10:00:00Z',
  base_amount: '15000.00',
  usage_charges: '0.00',
  addon_charges: '0.00',
  discount_amount: '0.00',
  tax_amount: '0.00',
  currency: 'UGX',
  notes: 'Test invoice notes',
};

describe('InvoiceDetailDialog', () => {
  it('does not render when open is false', () => {
    const { queryByTestId } = wrap(
      <InvoiceDetailDialog invoice={mockInvoice} open={false} onOpenChange={vi.fn()} />
    );
    expect(queryByTestId('dialog')).toBeNull();
  });

  it('renders dialog when open is true', () => {
    const { getByTestId } = wrap(
      <InvoiceDetailDialog invoice={mockInvoice} open={true} onOpenChange={vi.fn()} />
    );
    expect(getByTestId('dialog')).toBeTruthy();
  });

  it('shows Invoice Details title', () => {
    const { getByText } = wrap(
      <InvoiceDetailDialog invoice={mockInvoice} open={true} onOpenChange={vi.fn()} />
    );
    expect(getByText('Invoice Details')).toBeTruthy();
  });

  it('displays invoice number', () => {
    const { getByText } = wrap(
      <InvoiceDetailDialog invoice={mockInvoice} open={true} onOpenChange={vi.fn()} />
    );
    expect(getByText('INV-2024-001')).toBeTruthy();
  });

  it('shows invoice status badge', () => {
    const { getByTestId } = wrap(
      <InvoiceDetailDialog invoice={mockInvoice} open={true} onOpenChange={vi.fn()} />
    );
    expect(getByTestId('badge')).toBeTruthy();
  });

  it('shows Download PDF button', () => {
    const { getByText } = wrap(
      <InvoiceDetailDialog invoice={mockInvoice} open={true} onOpenChange={vi.fn()} />
    );
    expect(getByText('Download PDF')).toBeTruthy();
  });

  it('shows server-resolved billing-contact email action', () => {
    const { getByText } = wrap(
      <InvoiceDetailDialog invoice={mockInvoice} open={true} onOpenChange={vi.fn()} />
    );
    expect(getByText('Send to billing contact')).toBeTruthy();
  });

  it('shows Record Payment when balance > 0 and handler provided', () => {
    const { getByText } = wrap(
      <InvoiceDetailDialog
        invoice={mockInvoice}
        open={true}
        onOpenChange={vi.fn()}
        onRecordPayment={vi.fn()}
      />
    );
    expect(getByText('Record Payment')).toBeTruthy();
  });

  it('does not show Record Payment when balance is 0', () => {
    const paidInvoice = { ...mockInvoice, paid_amount: '15000.00' };
    const { queryByText } = wrap(
      <InvoiceDetailDialog
        invoice={paidInvoice}
        open={true}
        onOpenChange={vi.fn()}
        onRecordPayment={vi.fn()}
      />
    );
    expect(queryByText('Record Payment')).toBeNull();
  });

  it('shows notes when present', () => {
    const { getByText } = wrap(
      <InvoiceDetailDialog invoice={mockInvoice} open={true} onOpenChange={vi.fn()} />
    );
    expect(getByText('Test invoice notes')).toBeTruthy();
  });

  it('shows Base Subscription item', () => {
    const { getByText } = wrap(
      <InvoiceDetailDialog invoice={mockInvoice} open={true} onOpenChange={vi.fn()} />
    );
    expect(getByText('Base Subscription')).toBeTruthy();
  });

  it('renders every amount in the invoice row currency', () => {
    const { getAllByText, queryByText } = wrap(
      <InvoiceDetailDialog invoice={mockInvoice} open={true} onOpenChange={vi.fn()} />
    );
    expect(getAllByText('USh 15,000').length).toBeGreaterThan(0);
    expect(queryByText(/KSh/)).toBeNull();
  });

  it('does not expose an editable recipient that could redirect an invoice', () => {
    const { getByText, queryByPlaceholderText } = wrap(
      <InvoiceDetailDialog invoice={mockInvoice} open={true} onOpenChange={vi.fn()} />
    );
    expect(queryByPlaceholderText('billing@example.com')).toBeNull();
    expect(getByText(/configured billing contact, resolved securely by the server/i)).toBeTruthy();
  });

  it('sends the invoice email with server-resolved recipient scope', () => {
    emailMutate.mockClear();
    const { getByText } = wrap(
      <InvoiceDetailDialog invoice={mockInvoice} open={true} onOpenChange={vi.fn()} />
    );
    fireEvent.click(getByText('Send to billing contact'));
    expect(emailMutate).toHaveBeenCalledWith({
      invoiceId: 'inv1',
      sendOperationId: expect.stringMatching(/^[0-9a-f-]{36}$/),
    });
  });

  it('renders the real subscription-invoice shape without fabricating a zero line item', () => {
    const subscriptionInvoice = {
      id: 'sub-1',
      tenant_id: 't1',
      invoice_number: 'SUB-1',
      amount: '250000.00',
      currency: 'KES',
      status: 'pending',
      due_date: '2026-09-01',
      paid_date: null,
    } as any;
    const { getByText, getAllByText, queryByText } = wrap(
      <InvoiceDetailDialog invoice={subscriptionInvoice} open onOpenChange={vi.fn()} />
    );

    expect(getByText('Subscription charge')).toBeTruthy();
    expect(getAllByText('KSh 250,000').length).toBeGreaterThan(0);
    expect(queryByText('Base Subscription')).toBeNull();
    expect(queryByText('Amount unavailable')).toBeNull();
  });
});
