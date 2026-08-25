import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));
vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/usePDFInvoiceGeneration', async (importOriginal) => {
  const mod = await importOriginal() as Record<string, unknown>;
  const mocked: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(mod)) {
    if (typeof val === 'function' && key.startsWith('use')) {
      mocked[key] = () => ({
        generatePDF: { mutate: vi.fn(), isPending: false },
      });
    } else {
      mocked[key] = val;
    }
  }
  return mocked;
});

vi.mock('@/components/owner/billing/InvoiceDetailDialog', () => ({
  InvoiceDetailDialog: (props: any) => props.open ? <div data-testid="InvoiceDetailDialog" /> : null,
}));

vi.mock('@/components/owner/billing/RecordPaymentDialog', () => ({
  RecordPaymentDialog: (props: any) => props.open ? <div data-testid="RecordPaymentDialog" /> : null,
}));

vi.mock('@/components/owner/billing/MpesaSubscriptionPaymentDialog', () => ({
  MpesaSubscriptionPaymentDialog: (props: any) => props.open ? <div data-testid="MpesaSubscriptionPaymentDialog" /> : null,
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <span data-testid="badge" {...props}>{children}</span>,
}));

vi.mock('@/components/ui/table', () => ({
  Table: ({ children, ...props }: any) => <table data-testid="table" {...props}>{children}</table>,
  TableBody: ({ children, ...props }: any) => <tbody data-testid="tablebody" {...props}>{children}</tbody>,
  TableCell: ({ children, ...props }: any) => <td data-testid="tablecell" {...props}>{children}</td>,
  TableHead: ({ children, ...props }: any) => <th data-testid="tablehead" {...props}>{children}</th>,
  TableHeader: ({ children, ...props }: any) => <thead data-testid="tableheader" {...props}>{children}</thead>,
  TableRow: ({ children, ...props }: any) => <tr data-testid="tablerow" {...props}>{children}</tr>,
}));

import { InvoiceListCard } from '@/components/owner/billing/InvoiceListCard';
import { BillingInvoice } from '@/types/common';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const mockInvoices: BillingInvoice[] = [
  {
    id: 'inv1',
    tenant_id: 't1',
    organization_id: 'o1',
    plan_instance_id: 'pi1',
    invoice_number: 'INV-001',
    billing_period_start: '2024-01-01',
    billing_period_end: '2024-01-31',
    total_amount: '10000.00',
    paid_amount: '0.00',
    status: 'pending',
    due_date: '2024-02-15',
    paid_at: null,
    created_at: '2024-01-05T10:00:00Z',
    updated_at: '2024-01-05T10:00:00Z',
  },
  {
    id: 'inv2',
    tenant_id: 't1',
    organization_id: 'o1',
    plan_instance_id: 'pi1',
    invoice_number: 'INV-002',
    billing_period_start: '2024-02-01',
    billing_period_end: '2024-02-29',
    total_amount: '12000.00',
    paid_amount: '12000.00',
    status: 'paid',
    due_date: '2024-03-15',
    paid_at: '2024-02-20',
    created_at: '2024-02-05T10:00:00Z',
    updated_at: '2024-02-20T10:00:00Z',
  },
];

describe('InvoiceListCard', () => {
  it('renders without crashing with empty invoices', () => {
    const { container } = wrap(<InvoiceListCard invoices={[]} />);
    expect(container).toBeTruthy();
  });

  it('shows empty state message when no invoices', () => {
    const { getByText } = wrap(<InvoiceListCard invoices={[]} />);
    expect(getByText('No invoices found')).toBeTruthy();
  });

  it('shows card title', () => {
    const { getByText } = wrap(<InvoiceListCard invoices={[]} />);
    expect(getByText('Subscription Invoices')).toBeTruthy();
  });

  it('renders invoice rows when invoices provided', () => {
    const { getByText } = wrap(<InvoiceListCard invoices={mockInvoices} />);
    expect(getByText('INV-001')).toBeTruthy();
    expect(getByText('INV-002')).toBeTruthy();
  });

  it('shows table headers', () => {
    const { getByText } = wrap(<InvoiceListCard invoices={[]} />);
    expect(getByText('Invoice #')).toBeTruthy();
    expect(getByText('Amount')).toBeTruthy();
    expect(getByText('Status')).toBeTruthy();
  });

  it('shows status badges for each invoice', () => {
    const { getAllByTestId } = wrap(<InvoiceListCard invoices={mockInvoices} />);
    const badges = getAllByTestId('badge');
    expect(badges.length).toBeGreaterThan(0);
  });

  it('shows M-Pesa and Record Payment buttons for pending invoices', () => {
    const { getAllByTestId } = wrap(<InvoiceListCard invoices={mockInvoices} />);
    const buttons = getAllByTestId('button');
    expect(buttons.length).toBeGreaterThan(0);
  });

  it('formats a USD invoice as USD and does not offer an unusable M-Pesa action', () => {
    const usdInvoice: BillingInvoice & { currency: string } = {
      ...mockInvoices[0],
      total_amount: '50.00',
      currency: 'USD',
    };

    const { getAllByText, getByTitle, queryByText, queryByTitle } = wrap(
      <InvoiceListCard invoices={[usdInvoice]} />,
    );

    expect(getAllByText(/^\$ /)).toHaveLength(2);
    expect(queryByText(/KSh/)).toBeNull();
    expect(getByTitle('Record Payment')).toBeTruthy();
    expect(queryByTitle('Pay with M-Pesa')).toBeNull();
  });

  it('continues to offer M-Pesa for a pending KES invoice', () => {
    const kesInvoice: BillingInvoice & { currency: string } = {
      ...mockInvoices[0],
      currency: 'KES',
    };

    const { getByTitle } = wrap(<InvoiceListCard invoices={[kesInvoice]} />);

    expect(getByTitle('Pay with M-Pesa')).toBeTruthy();
  });

  it('renders table structure', () => {
    const { getByTestId } = wrap(<InvoiceListCard invoices={[]} />);
    expect(getByTestId('table')).toBeTruthy();
  });
});
