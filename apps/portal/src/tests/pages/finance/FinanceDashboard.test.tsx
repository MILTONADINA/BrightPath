import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

const wire = vi.hoisted(() => ({
  invoices: [] as unknown[],
  payments: [] as unknown[],
  stats: null as unknown,
}));

vi.mock('@/hooks/useFinance', () => ({
  useRecentInvoices: () => ({ data: wire.invoices, isLoading: false, error: null, refetch: vi.fn() }),
  useRecentPayments: () => ({ data: wire.payments, isLoading: false, error: null, refetch: vi.fn() }),
  useFinanceStats: () => ({ data: wire.stats, isLoading: false, error: null, refetch: vi.fn() }),
}));

// This stub was `formatCurrency: vi.fn()` — it returned UNDEFINED, so no
// assertion about a rendered amount (or its unit) was even possible. It now
// honours the real signature: (amount, currency = "KES").
vi.mock('@/lib/utils', () => ({
  formatCurrency: (amount: number, currency = 'KES') =>
    `${currency} ${amount.toLocaleString()}`,
  cn: (...args: unknown[]) => args.filter(Boolean).join(' '),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

vi.mock('@/components/shared/LoadingSpinner', () => ({
  LoadingSpinner: ({ children, ...props }: any) => <div data-testid="loadingspinner" {...props}>{children}</div>
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ children, ...props }: any) => <div data-testid="errorstate" {...props}>{children}</div>
}));

/**
 * This stub used to drop `columns` and `data` on the floor, so no cell
 * renderer ever ran — the money cells (and the KES literal in them) were
 * unobservable by construction. It now renders each column's `cell` for each
 * row, which is all the real DataTable does that matters here.
 */
vi.mock('@/components/table/DataTable', () => ({
  DataTable: ({ columns = [], data = [] }: any) => (
    <div data-testid="datatable">
      {data.map((original: any, r: number) => (
        <div key={r} data-testid="datatable-row">
          {columns.map((col: any, c: number) => (
            <span key={c}>
              {col.cell ? col.cell({ row: { original } }) : original[col.accessorKey]}
            </span>
          ))}
        </div>
      ))}
    </div>
  ),
}));

vi.mock('@/pages/finance/FinanceMetricsCards', () => ({
  FinanceMetricsCards: (props: any) => <div data-testid="FinanceMetricsCards">{props.children || 'FinanceMetricsCards'}</div>
}));

vi.mock('@/pages/finance/RecentPaymentsCard', () => ({
  RecentPaymentsCard: (props: any) => <div data-testid="RecentPaymentsCard">{props.children || 'RecentPaymentsCard'}</div>
}));

vi.mock('@/pages/finance/FinanceQuickActions', () => ({
  FinanceQuickActions: (props: any) => <div data-testid="FinanceQuickActions">{props.children || 'FinanceQuickActions'}</div>
}));

import FinanceDashboard from '@/pages/finance/FinanceDashboard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('FinanceDashboard', () => {
  it('shows the Finance Dashboard header and "No invoices yet" when there are no recent invoices', () => {
    wire.invoices = [];
    const { getByTestId, getByText, queryByTestId } = wrap(<FinanceDashboard />);
    expect(getByTestId('pageheader').getAttribute('title')).toBe('Finance Dashboard');
    expect(getByText('No invoices yet')).toBeTruthy();
    expect(queryByTestId('errorstate')).toBeNull();
  });

  /**
   * The metric TILES state the tenant's unit (invoice-stats.helper narrows
   * them to one currency), but the invoice table beneath them is not
   * currency-filtered at all, and its three money cells called
   * `formatCurrency(x)` — the one-argument form, defaulting to KES.
   */
  it("REGRESSION: the invoice table labels each row in its OWN currency", () => {
    wire.invoices = [
      {
        id: 'inv-1',
        invoice_number: 'INV-1',
        total_amount: 5000,
        amount_paid: 2000,
        currency: 'NGN',
        status: 'partial',
        due_date: null,
        created_at: '2026-03-01',
        students: { first_name: 'Ada', last_name: 'O' },
      },
    ];
    const { getByText, queryByText } = wrap(<FinanceDashboard />);
    expect(getByText('NGN 5000.00')).toBeTruthy();
    expect(getByText('NGN 2000.00')).toBeTruthy();
    expect(getByText('NGN 3000.00')).toBeTruthy();
    expect(queryByText('KES 5000.00')).toBeNull();
  });

  it('fails closed rather than inventing a unit when the column is ABSENT', () => {
    wire.invoices = [
      {
        id: 'inv-2',
        invoice_number: 'INV-2',
        total_amount: 100,
        amount_paid: 0,
        status: 'pending',
        due_date: null,
        created_at: '2026-03-01',
      },
    ];
    const { getAllByText } = wrap(<FinanceDashboard />);
    expect(getAllByText('Currency unavailable').length).toBeGreaterThan(0);
  });

  it('treats a stored NULL as the legacy KES row it is', () => {
    wire.invoices = [
      {
        id: 'inv-3',
        invoice_number: 'INV-3',
        total_amount: 100,
        amount_paid: 0,
        currency: null,
        status: 'pending',
        due_date: null,
        created_at: '2026-03-01',
      },
    ];
    const { getAllByText } = wrap(<FinanceDashboard />);
    expect(getAllByText('KES 100.00').length).toBeGreaterThan(0);
  });
});
