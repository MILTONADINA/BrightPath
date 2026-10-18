import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: vi.fn() }) }));

// Hoisted so the page's own module-level mock factory can read it; each test
// rewrites `state` to drive the REAL page through its real transform.
const billing = vi.hoisted(() => ({
  state: { data: undefined as any, isLoading: false, error: null as unknown },
  updateInvoice: { mutate: (..._a: any[]) => {}, isPending: false },
}));

const page = (data: any[], totals: any = { paid: [], pending: [], overdue: [] }) => ({
  data,
  meta: { total: data.length, page: 1, limit: 100, hasMore: false },
  totals,
});

vi.mock('@/hooks/useSubscriptionBilling', () => ({
  usePlatformInvoices: () => billing.state,
  useSubscriptionBilling: () => ({ updateInvoice: billing.updateInvoice }),
}));

vi.mock('@/lib/api/financial', () => ({
  downloadPlatformSubscriptionInvoicePdf: vi.fn(async () => 'blob:pdf'),
  resendPlatformSubscriptionInvoice: vi.fn(async () => ({ sent: true })),
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ children, ...props }: any) => <div data-testid="errorstate" {...props}>{children}</div>
}));

vi.mock('@/components/DashboardLayout', () => ({
  DashboardLayout: ({ children, ...props }: any) => <div data-testid="dashboardlayout" {...props}>{children}</div>
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/table', () => ({
  Table: ({ children, ...props }: any) => <div data-testid="table" {...props}>{children}</div>,
  TableBody: ({ children, ...props }: any) => <div data-testid="tablebody" {...props}>{children}</div>,
  TableCell: ({ children, ...props }: any) => <div data-testid="tablecell" {...props}>{children}</div>,
  TableHead: ({ children, ...props }: any) => <div data-testid="tablehead" {...props}>{children}</div>,
  TableHeader: ({ children, ...props }: any) => <div data-testid="tableheader" {...props}>{children}</div>,
  TableRow: ({ children, ...props }: any) => <div data-testid="tablerow" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <span data-testid="badge" {...props}>{children}</span>
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, ...props }: any) => <div data-testid="select" {...props}>{children}</div>,
  SelectContent: ({ children, ...props }: any) => <div data-testid="selectcontent" {...props}>{children}</div>,
  SelectItem: ({ children, ...props }: any) => <div data-testid="selectitem" {...props}>{children}</div>,
  SelectTrigger: ({ children, ...props }: any) => <div data-testid="selecttrigger" {...props}>{children}</div>,
  SelectValue: ({ children, ...props }: any) => <div data-testid="selectvalue" {...props}>{children}</div>,
}));

vi.mock('@/pages/platform/InvoiceEditDialog', () => ({
  InvoiceEditDialog: (props: any) => <div data-testid="InvoiceEditDialog">InvoiceEditDialog</div>,
}));

// Paid-at instant rendering is pinned for determinism.
vi.mock('date-fns', async () => {
  const actual = await vi.importActual<typeof import('date-fns')>('date-fns');
  return { ...actual, format: () => '2026-01-01' };
});

import InvoiceManagement from '@/pages/platform/InvoiceManagement';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

beforeEach(() => {
  billing.state = { data: page([]), isLoading: false, error: null };
  billing.updateInvoice = { mutate: vi.fn(), isPending: false };
});

describe('InvoiceManagement', () => {
  it('renders the real page inside the dashboard layout', () => {
    const { getByTestId } = wrap(<InvoiceManagement />);
    expect(getByTestId('dashboardlayout')).toBeTruthy();
    expect(screen.getByText('Invoice Management')).toBeTruthy();
    expect(screen.getByText('View and manage subscription invoices')).toBeTruthy();
  });

  it('renders the stat cards and the invoice table headings', () => {
    wrap(<InvoiceManagement />);
    for (const label of ['Total Invoices', 'Collected', 'Pending', 'Overdue', 'Invoices']) {
      expect(screen.getAllByText(label).length).toBeGreaterThan(0);
    }
    for (const head of ['Invoice #', 'Tenant', 'Amount', 'Status', 'Due Date', 'Paid On']) {
      expect(screen.getByText(head)).toBeTruthy();
    }
  });

  it('maps the backend DTO keys (amount, paid_date) onto real rows', () => {
    billing.state = {
      data: page([
        {
          id: 'inv-1', tenant_id: 't1', tenant_name: 'Sunrise Academy',
          invoice_number: 'INV-00001', amount: '1500.50', currency: 'KES',
          due_date: '2026-01-10T00:00:00.000Z', paid_date: '2026-01-05T00:00:00.000Z',
        },
      ], { paid: [{ currency: 'KES', amount: 1500.5 }], pending: [], overdue: [] }),
      isLoading: false,
      error: null,
    };
    wrap(<InvoiceManagement />);
    expect(screen.getByText('INV-00001')).toBeTruthy();
    expect(screen.getByText('Sunrise Academy')).toBeTruthy();
    // `amount` arrives as a Decimal JSON string and remains exact through mapping.
    // It appears twice: the table cell and the derived "Collected" stat. Both
    // remain exact through mapping and use the shared currency display authority.
    expect(screen.getAllByText('KSh 1,500.5')).toHaveLength(2);
    const row = screen.getByText('INV-00001').closest('[data-testid="tablerow"]')!;
    expect(within(row as HTMLElement).getByText('Paid')).toBeTruthy();
    // A paid invoice offers no resend action.
    expect(screen.queryByLabelText('Resend invoice INV-00001')).toBeNull();
  });

  it('R121-35 / INV-TIME-001: trusts backend overdue status across tenant zones', () => {
    billing.state = {
      data: page([
        {
          id: 'inv-2', tenant_id: 't1', tenant_name: 'Valley High',
          invoice_number: 'INV-00002', amount: '200', currency: 'USD',
          status: 'overdue', due_date: '2026-08-21T00:00:00.000Z', paid_date: null,
        },
      ]),
      isLoading: false,
      error: null,
    };
    wrap(<InvoiceManagement />);
    const row = screen.getByText('INV-00002').closest('[data-testid="tablerow"]')!;
    expect(within(row as HTMLElement).getByText('Overdue')).toBeTruthy();
    // Unpaid invoices expose the resend action; paid ones do not.
    expect(screen.getByLabelText('Resend invoice INV-00002')).toBeTruthy();
  });

  it('does not invent overdue from a past date when the backend says pending', () => {
    billing.state = {
      data: page([{
        id: 'inv-3', tenant_id: 't2', tenant_name: 'Coastal School',
        invoice_number: 'INV-00003', amount: '200', currency: 'USD',
        status: 'pending', due_date: '2020-01-01T00:00:00.000Z', paid_date: null,
      }]),
      isLoading: false,
      error: null,
    };
    wrap(<InvoiceManagement />);
    const row = screen.getByText('INV-00003').closest('[data-testid="tablerow"]')!;
    expect(within(row as HTMLElement).getByText('Pending')).toBeTruthy();
    expect(within(row as HTMLElement).queryByText('Overdue')).toBeNull();
  });

  it('shows the loading shell instead of the table while invoices load', () => {
    billing.state = { data: undefined as any, isLoading: true, error: null };
    wrap(<InvoiceManagement />);
    expect(screen.getByTestId('dashboardlayout')).toBeTruthy();
    expect(screen.queryByText('Invoice Management')).toBeNull();
  });

  it('renders the error state when the query fails', () => {
    billing.state = { data: undefined as any, isLoading: false, error: new Error('boom') };
    wrap(<InvoiceManagement />);
    expect(screen.getByTestId('errorstate')).toBeTruthy();
    expect(screen.queryByText('Invoice Management')).toBeNull();
  });
});
