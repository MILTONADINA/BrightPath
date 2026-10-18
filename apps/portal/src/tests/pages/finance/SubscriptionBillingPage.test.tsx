import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { formatStoredFeeMoney } from '@/lib/fee-currency';

// Mutable search-param state so individual tests can drive ?upgrade=true.
const setSearchParamsSpy = vi.fn();
let currentSearch = new URLSearchParams();
const billingState = vi.hoisted(() => ({
  invoices: [] as unknown[],
  payments: [] as unknown[],
  summary: undefined as undefined | {
    totalInvoices: number;
    paidInvoices: number;
    pendingInvoices: number;
    overdueInvoices: number;
    amountsByCurrency: Array<{
      currency: string;
      totalRevenue: string;
      thisMonthRevenue: string;
      pendingAmount: string;
    }>;
  },
  paymentTotal: 0,
  hasMoreInvoices: false,
  hasMorePayments: false,
  loadMoreInvoices: vi.fn(),
  loadMorePayments: vi.fn(),
  error: null as Error | null,
  retry: vi.fn(),
}));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => vi.fn(),
    useParams: () => ({}),
    useSearchParams: () => [currentSearch, setSearchParamsSpy],
    useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }),
  };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

// Mirror the REAL useSubscriptionBilling return shape: invoices/payments plus
// a single combined isLoading flag (no subscription/error/per-query flags).
vi.mock('@/hooks/useSubscriptionBilling', () => ({
  useSubscriptionBilling: () => ({
    invoices: billingState.invoices,
    payments: billingState.payments,
    summary: billingState.summary,
    paymentTotal: billingState.paymentTotal,
    hasMoreInvoices: billingState.hasMoreInvoices,
    hasMorePayments: billingState.hasMorePayments,
    loadMoreInvoices: billingState.loadMoreInvoices,
    loadMorePayments: billingState.loadMorePayments,
    isLoadingMoreInvoices: false,
    isLoadingMorePayments: false,
    isLoading: false,
    error: billingState.error,
    retry: billingState.retry,
  })
}));

// Surface the upgrade dialog's open state so the deep-link branch is observable.
vi.mock('@/components/settings/UpgradeRequestDialog', () => ({
  UpgradeRequestDialog: ({ open }: { open: boolean }) =>
    open ? <div data-testid="upgrade-dialog">upgrade open</div> : null,
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ error, retry }: any) => (
    <div data-testid="errorstate" data-error-message={error?.message}>
      <button onClick={retry}>Retry</button>
    </div>
  )
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>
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

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, ...props }: any) => <div data-testid="tabs" {...props}>{children}</div>,
  TabsContent: ({ children, ...props }: any) => <div data-testid="tabscontent" {...props}>{children}</div>,
  TabsList: ({ children, ...props }: any) => <div data-testid="tabslist" {...props}>{children}</div>,
  TabsTrigger: ({ children, ...props }: any) => <div data-testid="tabstrigger" {...props}>{children}</div>
}));

import SubscriptionBillingPage from '@/pages/finance/SubscriptionBillingPage';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('SubscriptionBillingPage', () => {
  beforeEach(() => {
    setSearchParamsSpy.mockClear();
    currentSearch = new URLSearchParams();
    billingState.invoices = [];
    billingState.payments = [];
    billingState.summary = {
      totalInvoices: 0,
      paidInvoices: 0,
      pendingInvoices: 0,
      overdueInvoices: 0,
      amountsByCurrency: [],
    };
    billingState.paymentTotal = 0;
    billingState.hasMoreInvoices = false;
    billingState.hasMorePayments = false;
    billingState.loadMoreInvoices.mockClear();
    billingState.loadMorePayments.mockClear();
    billingState.error = null;
    billingState.retry.mockClear();
  });

  it('renders the canonical invoice date when created_at is absent', () => {
    billingState.invoices = [{
      id: 'inv-1',
      amount: 50,
      currency: 'USD',
      status: 'pending',
      due_date: '2026-08-15T00:00:00.000Z',
    }];

    wrap(<SubscriptionBillingPage />);

    expect(screen.getByText('Aug 15, 2026')).toBeInTheDocument();
  });

  it('renders the canonical payment method field', () => {
    billingState.payments = [{
      id: 'payment-1',
      amount: 50,
      currency: 'USD',
      status: 'completed',
      method: 'M-Pesa',
      created_at: '2026-08-01T10:30:00.000Z',
    }];

    wrap(<SubscriptionBillingPage />);

    expect(screen.getByText('M-Pesa')).toBeInTheDocument();
  });

  it('includes completed partial receipts in Total Paid', () => {
    billingState.invoices = [{
      id: 'invoice-1',
      amount: 100,
      status: 'partial',
      currency: 'USD',
      due_date: '2026-08-15T00:00:00.000Z',
    }];
    billingState.payments = [{
      id: 'payment-1',
      invoice_id: 'invoice-1',
      amount: 40,
      currency: 'USD',
      status: 'completed',
      method: 'card',
      created_at: '2026-08-01T10:30:00.000Z',
    }];
    billingState.summary = {
      totalInvoices: 1,
      paidInvoices: 0,
      pendingInvoices: 0,
      overdueInvoices: 0,
      amountsByCurrency: [{
        currency: 'USD', totalRevenue: '40.00',
        thisMonthRevenue: '40.00', pendingAmount: '60.00',
      }],
    };

    wrap(<SubscriptionBillingPage />);

    const totalPaidCard = screen.getByText('Total Paid').closest('[data-testid="card"]');
    expect(totalPaidCard).not.toBeNull();
    expect(totalPaidCard?.textContent).toContain(formatStoredFeeMoney(40, 'USD'));
  });

  it('fails closed instead of showing zero totals when a ledger query fails', () => {
    billingState.invoices = [{ id: 'invoice-1', amount: 100, currency: 'USD', status: 'partial' }];
    billingState.error = new Error('payments unavailable');

    wrap(<SubscriptionBillingPage />);

    expect(screen.getByTestId('errorstate')).toHaveAttribute('data-error-message', 'payments unavailable');
    expect(screen.queryByText('Total Paid')).toBeNull();
  });

  it('does not double-count a paid invoice and its completed payment', () => {
    billingState.invoices = [{
      id: 'invoice-1', amount: 100, status: 'paid', currency: 'USD',
      due_date: '2026-08-15T00:00:00.000Z',
    }];
    billingState.payments = [{
      id: 'payment-1', invoice_id: 'invoice-1', amount: 100,
      currency: 'USD',
      status: 'completed', method: 'card', created_at: '2026-08-01T10:30:00.000Z',
    }];
    billingState.summary = {
      totalInvoices: 1,
      paidInvoices: 1,
      pendingInvoices: 0,
      overdueInvoices: 0,
      amountsByCurrency: [{
        currency: 'USD', totalRevenue: '100.00',
        thisMonthRevenue: '100.00', pendingAmount: '0.00',
      }],
    };

    wrap(<SubscriptionBillingPage />);

    const totalPaidCard = screen.getByText('Total Paid').closest('[data-testid="card"]');
    expect(totalPaidCard).not.toBeNull();
    expect(totalPaidCard?.textContent).toContain(formatStoredFeeMoney(100, 'USD'));
    expect(totalPaidCard?.textContent).not.toContain(formatStoredFeeMoney(200, 'USD'));
  });

  it('preserves paid legacy invoices that have no payment row', () => {
    billingState.invoices = [{
      id: 'legacy-invoice', amount: 75, status: 'paid', currency: 'USD',
      due_date: '2020-08-15T00:00:00.000Z',
    }];
    billingState.summary = {
      totalInvoices: 1,
      paidInvoices: 1,
      pendingInvoices: 0,
      overdueInvoices: 0,
      amountsByCurrency: [{
        currency: 'USD', totalRevenue: '75.00',
        thisMonthRevenue: '0.00', pendingAmount: '0.00',
      }],
    };

    wrap(<SubscriptionBillingPage />);

    const totalPaidCard = screen.getByText('Total Paid').closest('[data-testid="card"]');
    expect(totalPaidCard).not.toBeNull();
    expect(totalPaidCard?.textContent).toContain(formatStoredFeeMoney(75, 'USD'));
  });

  it('does not collapse completed payments in different currencies into one amount', () => {
    billingState.invoices = [{
      id: 'legacy-kes', amount: 75, currency: 'KES', status: 'paid',
      due_date: '2020-08-15T00:00:00.000Z',
    }];
    billingState.payments = [{
      id: 'payment-usd', invoice_id: 'other-invoice', amount: 25, currency: 'USD',
      status: 'completed', method: 'card', created_at: '2026-08-01T10:30:00.000Z',
    }];
    billingState.summary = {
      totalInvoices: 1,
      paidInvoices: 1,
      pendingInvoices: 0,
      overdueInvoices: 0,
      amountsByCurrency: [
        { currency: 'KES', totalRevenue: '75.00', thisMonthRevenue: '0.00', pendingAmount: '0.00' },
        { currency: 'USD', totalRevenue: '25.00', thisMonthRevenue: '25.00', pendingAmount: '0.00' },
      ],
    };

    wrap(<SubscriptionBillingPage />);

    const totalPaidCard = screen.getByText('Total Paid').closest('[data-testid="card"]');
    expect(totalPaidCard?.textContent).toContain(formatStoredFeeMoney('75.00', 'KES'));
    expect(totalPaidCard?.textContent).toContain(formatStoredFeeMoney('25.00', 'USD'));
    expect(totalPaidCard?.textContent).not.toContain(formatStoredFeeMoney(100, 'USD'));
  });

  it('labels partial pages and lets the operator load older invoices', () => {
    billingState.invoices = [{
      id: 'newest', amount: '5.00', currency: 'USD', status: 'pending',
      due_date: '2026-08-15',
    }];
    billingState.summary = {
      totalInvoices: 501,
      paidInvoices: 0,
      pendingInvoices: 501,
      overdueInvoices: 0,
      amountsByCurrency: [],
    };
    billingState.hasMoreInvoices = true;

    wrap(<SubscriptionBillingPage />);

    expect(screen.getByText('Showing 1 of 501 invoices')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Load older invoices'));
    expect(billingState.loadMoreInvoices).toHaveBeenCalledTimes(1);
  });

  it('renders without crashing', () => {
    const { container } = wrap(<SubscriptionBillingPage />);
    expect(container).toBeTruthy();
  });

  it('does not auto-open the upgrade dialog without the deep-link param', () => {
    wrap(<SubscriptionBillingPage />);
    expect(screen.queryByTestId('upgrade-dialog')).toBeNull();
    expect(setSearchParamsSpy).not.toHaveBeenCalled();
  });

  // R6-29 regression: the quota-block "Upgrade Plan" CTA deep-links here with
  // ?upgrade=true. The page MUST surface the upgrade flow and strip the param.
  it('auto-surfaces the upgrade flow when ?upgrade=true is present', () => {
    currentSearch = new URLSearchParams('upgrade=true');
    wrap(<SubscriptionBillingPage />);
    expect(screen.getByTestId('upgrade-dialog')).toBeInTheDocument();
  });

  it('strips ?upgrade=true after consuming it', () => {
    currentSearch = new URLSearchParams('upgrade=true');
    wrap(<SubscriptionBillingPage />);
    expect(setSearchParamsSpy).toHaveBeenCalledTimes(1);
    const next = setSearchParamsSpy.mock.calls[0][0] as URLSearchParams;
    expect(next.has('upgrade')).toBe(false);
    expect(setSearchParamsSpy.mock.calls[0][1]).toEqual({ replace: true });
  });
});
