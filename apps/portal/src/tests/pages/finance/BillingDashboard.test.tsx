import { describe, it, expect, vi, beforeEach } from 'vitest';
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

// Mutable so individual tests can feed real DTO rows through the page.
const hookState = vi.hoisted(() => ({
  value: { stats: undefined, recentActivity: undefined, upcomingDue: undefined, isLoading: false, error: null } as any,
}));
vi.mock('@/hooks/useBillingDashboard', () => ({
  useBillingDashboard: () => hookState.value,
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ children, ...props }: any) => <div data-testid="errorstate" {...props}>{children}</div>
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>
}));

vi.mock('@/components/ui/table', () => ({
  Table: ({ children, ...props }: any) => <div data-testid="table" {...props}>{children}</div>,
  TableBody: ({ children, ...props }: any) => <div data-testid="tablebody" {...props}>{children}</div>,
  TableCell: ({ children, ...props }: any) => <div data-testid="tablecell" {...props}>{children}</div>,
  TableHead: ({ children, ...props }: any) => <div data-testid="tablehead" {...props}>{children}</div>,
  TableHeader: ({ children, ...props }: any) => <div data-testid="tableheader" {...props}>{children}</div>,
  TableRow: ({ children, ...props }: any) => <div data-testid="tablerow" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

import BillingDashboard from '@/pages/finance/BillingDashboard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

// Exactly what invoiceDto in backend/src/finance/finance-subscriptions.service.ts
// puts on the wire for /finance/subscription-invoices/{recent,upcoming} — no
// total_amount, no paid_amount, no created_at.
const dtoRow = {
  id: 'inv-1',
  tenant_id: 't1',
  invoice_number: 'SUB-2026-0042',
  amount: 1234.5,
  currency: 'KES',
  status: 'pending' as const,
  due_date: '2026-08-01T00:00:00.000Z',
};

describe('BillingDashboard', () => {
  beforeEach(() => {
    hookState.value = { stats: undefined, recentActivity: undefined, upcomingDue: undefined, isLoading: false, error: null };
  });

  it('shows both empty-list messages when there is no recent or upcoming activity', () => {
    const { getByText, queryByTestId } = wrap(<BillingDashboard />);
    expect(getByText('No recent activity')).toBeInTheDocument();
    expect(getByText('✓ No upcoming due invoices')).toBeInTheDocument();
    expect(queryByTestId('errorstate')).not.toBeInTheDocument();
  });

  it('shows only a spinner while billing data loads', () => {
    hookState.value = { ...hookState.value, isLoading: true };
    const { getByRole, queryByText } = wrap(<BillingDashboard />);
    expect(getByRole('progressbar')).toBeInTheDocument();
    expect(queryByText('No recent activity')).not.toBeInTheDocument();
  });

  it('shows the load-failure state instead of empty lists when billing data errors', () => {
    hookState.value = { ...hookState.value, error: new Error('billing offline') };
    const { getByTestId, queryByText } = wrap(<BillingDashboard />);
    expect(getByTestId('errorstate')).toHaveAttribute('title', 'Failed to load');
    expect(queryByText('No recent activity')).not.toBeInTheDocument();
    expect(queryByText('✓ No upcoming due invoices')).not.toBeInTheDocument();
  });

  it('renders the invoice number and the DTO amount field in Recent Activity', () => {
    hookState.value = { ...hookState.value, recentActivity: [dtoRow] };
    const { container } = wrap(<BillingDashboard />);
    // Regression: the page read inv.invoice_number/inv.total_amount off a local
    // interface the API never returns, so this column was blank and the amount
    // rendered as a bare currency prefix.
    expect(container.textContent).toContain('SUB-2026-0042');
    expect(container.textContent).toContain('KSh 1,234.5');
  });

  it('renders the amount due in Upcoming Due from the DTO amount field', () => {
    hookState.value = { ...hookState.value, upcomingDue: [dtoRow] };
    const { container } = wrap(<BillingDashboard />);
    expect(container.textContent).toContain('SUB-2026-0042');
    // Previously computed (total_amount || 0) - (paid_amount || 0), so the amount
    // due always rendered as zero no matter what the invoice was worth.
    expect(container.textContent).toContain('KSh 1,234.5');
  });

  it('does not label a KES-denominated subscription invoice as dollars', () => {
    hookState.value = { ...hookState.value, recentActivity: [dtoRow] };
    const { getByText } = wrap(<BillingDashboard />);
    const invoiceRow = getByText('SUB-2026-0042').closest('[data-testid="tablerow"]');

    // The previous hardcoded "$" made a KES 1,234.50 invoice visibly claim a
    // USD denomination. Scope the negative assertion to its row because the KPI
    // aggregate has no currency contract yet and deliberately remains unchanged.
    expect(invoiceRow?.textContent).toContain('KSh 1,234.5');
    expect(invoiceRow?.textContent).not.toContain('$');
  });

  it('renders aggregate subscription amounts separately by currency', () => {
    hookState.value = {
      ...hookState.value,
      stats: {
        amountsByCurrency: [
          { currency: 'KES', totalRevenue: '1000.00', thisMonthRevenue: '0.00', pendingAmount: '250.00' },
          { currency: 'USD', totalRevenue: '25.50', thisMonthRevenue: '25.50', pendingAmount: '0.00' },
        ],
        overdueInvoices: 0,
        totalInvoices: 2,
        paidInvoices: 1,
      },
    };

    const { container } = wrap(<BillingDashboard />);

    expect(container.textContent).toContain('KSh 1,000');
    expect(container.textContent).toContain('$ 25.5');
    expect(container.textContent).not.toContain('$1,025.5');
  });
});
