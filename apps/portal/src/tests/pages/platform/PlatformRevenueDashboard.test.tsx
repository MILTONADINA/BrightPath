import { afterEach, describe, it, expect, vi } from 'vitest';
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

// Mock data mirrors the REAL backend response shapes: MrrData exposes
// current_mrr/projected_arr, and outstanding is an OutstandingData[] array of
// per-tenant rollups (amount/days_overdue), never a single object.
// Mutable so a test can supply multi-currency top-tenant rows (the default [] keeps
// the other tests unchanged). vi.hoisted keeps it initialised before the factory runs.
const fx = vi.hoisted(() => ({
  topTenants: [] as any[],
  outstanding: [
    { tenant_id: 't1', tenant_name: 'A', amount: '30000.00', currency: 'KES', byCurrency: [{ currency: 'USD', revenue: '230.77' }], mixedCurrency: false, unconvertedCurrencies: [], due_date: '2026-01-01', days_overdue: 10, invoice_count: 2 },
    { tenant_id: 't2', tenant_name: 'B', amount: '15000.00', currency: 'KES', byCurrency: [{ currency: 'USD', revenue: '115.38' }], mixedCurrency: false, unconvertedCurrencies: [], due_date: '2026-02-01', days_overdue: 5, invoice_count: 1 },
    { tenant_id: 't3', tenant_name: 'C', amount: '5000.00', currency: 'KES', byCurrency: [{ currency: 'USD', revenue: '38.46' }], mixedCurrency: false, unconvertedCurrencies: [], due_date: '2026-12-01', days_overdue: 0, invoice_count: 1 },
  ] as any[],
  monthlyRevenue: [
    { month: '2026-01', revenue: '100000.00' },
    { month: '2026-02', revenue: '120000.00' },
  ] as any[],
  errors: {
    mrr: null as Error | null,
    monthly: null as Error | null,
    plan: null as Error | null,
    country: null as Error | null,
    tenants: null as Error | null,
    outstanding: null as Error | null,
  },
}));

vi.mock('@/hooks/usePlatformRevenue', () => ({
  useMrrData: () => ({ data: { current_mrr: '120000.00', previous_mrr: '100000.00', growth_rate: 20, projected_arr: '1440000.00' }, error: fx.errors.mrr, refetch: vi.fn() }),
  useMonthlyRevenue: () => ({ data: fx.monthlyRevenue, error: fx.errors.monthly, refetch: vi.fn() }),
  useRevenueByPlan: () => ({ data: [], error: fx.errors.plan, refetch: vi.fn() }),
  useRevenueByCountry: () => ({ data: [], error: fx.errors.country, refetch: vi.fn() }),
  useTopPayingTenants: () => ({ data: fx.topTenants, error: fx.errors.tenants, refetch: vi.fn() }),
  useOutstandingInvoices: () => ({
    data: fx.outstanding,
    error: fx.errors.outstanding,
    refetch: vi.fn(),
  }),
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ error }: any) => <div data-testid="errorstate" data-error-message={error?.message} />
}));

vi.mock('@/components/DashboardLayout', () => ({
  DashboardLayout: ({ children, ...props }: any) => <div data-testid="dashboardlayout" {...props}>{children}</div>
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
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

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <span data-testid="badge" {...props}>{children}</span>
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, ...props }: any) => <div data-testid="tabs" {...props}>{children}</div>,
  TabsContent: ({ children, ...props }: any) => <div data-testid="tabscontent" {...props}>{children}</div>,
  TabsList: ({ children, ...props }: any) => <div data-testid="tabslist" {...props}>{children}</div>,
  TabsTrigger: ({ children, ...props }: any) => <button data-testid="tabstrigger" {...props}>{children}</button>,
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, ...props }: any) => <div data-testid="select" {...props}>{children}</div>,
  SelectContent: ({ children, ...props }: any) => <div data-testid="selectcontent" {...props}>{children}</div>,
  SelectItem: ({ children, ...props }: any) => <div data-testid="selectitem" {...props}>{children}</div>,
  SelectTrigger: ({ children, ...props }: any) => <div data-testid="selecttrigger" {...props}>{children}</div>,
  SelectValue: ({ children, ...props }: any) => <div data-testid="selectvalue" {...props}>{children}</div>,
}));

vi.mock('@/pages/platform/RevenueChartsSection', () => ({
  RevenueTrendChart: (props: any) => (
    <div
      data-testid="RevenueTrendChart"
      data-months={props.monthlyRevenue?.map((row: any) => row.month).join(',') ?? ''}
    >
      RevenueTrendChart
    </div>
  ),
  RevenueByPlanChart: () => <div data-testid="RevenueByPlanChart">RevenueByPlanChart</div>,
  RevenueByCountryChart: () => <div data-testid="RevenueByCountryChart">RevenueByCountryChart</div>,
}));

// The page's only recharts consumer (RevenueChartsSection) is mocked above, so
// the real page renders fine under jsdom without a ResizeObserver hang.
import PlatformRevenueDashboard from '@/pages/platform/PlatformRevenueDashboard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('PlatformRevenueDashboard', () => {
  afterEach(() => {
    fx.topTenants = [];
    fx.outstanding = [
      { tenant_id: 't1', tenant_name: 'A', amount: '30000.00', currency: 'KES', byCurrency: [{ currency: 'USD', revenue: '230.77' }], mixedCurrency: false, unconvertedCurrencies: [], due_date: '2026-01-01', days_overdue: 10, invoice_count: 2 },
      { tenant_id: 't2', tenant_name: 'B', amount: '15000.00', currency: 'KES', byCurrency: [{ currency: 'USD', revenue: '115.38' }], mixedCurrency: false, unconvertedCurrencies: [], due_date: '2026-02-01', days_overdue: 5, invoice_count: 1 },
      { tenant_id: 't3', tenant_name: 'C', amount: '5000.00', currency: 'KES', byCurrency: [{ currency: 'USD', revenue: '38.46' }], mixedCurrency: false, unconvertedCurrencies: [], due_date: '2026-12-01', days_overdue: 0, invoice_count: 1 },
    ];
    fx.monthlyRevenue = [
      { month: '2026-01', revenue: '100000.00' },
      { month: '2026-02', revenue: '120000.00' },
    ];
    Object.values(fx.errors).forEach((_error, index) => {
      const key = Object.keys(fx.errors)[index] as keyof typeof fx.errors;
      fx.errors[key] = null;
    });
  });

  it('shows the Revenue Dashboard heading and 20.0% month-over-month growth (100k -> 120k) with no error', () => {
    const { getByRole, getByText, queryByTestId } = wrap(<PlatformRevenueDashboard />);
    expect(getByRole('heading', { level: 1, name: 'Revenue Dashboard' })).toBeInTheDocument();
    expect(getByText('20.0%')).toBeInTheDocument();
    expect(queryByTestId('errorstate')).toBeNull();
  });

  it('renders the dashboard layout', () => {
    const { getByTestId } = wrap(<PlatformRevenueDashboard />);
    expect(getByTestId('dashboardlayout')).toBeTruthy();
  });

  it('renders MRR and ARR from current_mrr / projected_arr', () => {
    const { getByText } = wrap(<PlatformRevenueDashboard />);
    expect(getByText('USD 120,000')).toBeTruthy();
    expect(getByText('USD 1,440,000')).toBeTruthy();
  });

  it('does not show a range selector that leaves every revenue query unchanged', () => {
    const { getByTestId, queryByTestId, queryByText } = wrap(
      <PlatformRevenueDashboard />,
    );

    expect(queryByTestId('select')).toBeNull();
    expect(queryByText('Last 6 months')).toBeNull();
    expect(queryByText('Last 12 months')).toBeNull();
    expect(queryByText('All time')).toBeNull();
    expect(getByTestId('RevenueTrendChart')).toHaveAttribute(
      'data-months',
      '2026-01,2026-02',
    );
  });

  it.each(['mrr', 'monthly', 'plan', 'country', 'tenants', 'outstanding'] as const)(
    'fails closed when the %s revenue query fails',
    (query) => {
      fx.errors[query] = new Error(`${query} unavailable`);

      const { getByTestId, queryByText } = wrap(<PlatformRevenueDashboard />);

      expect(getByTestId('errorstate').getAttribute('data-error-message')).toBe(`${query} unavailable`);
      expect(queryByText('USD 120,000')).toBeNull();
    },
  );

  it('labels each top tenant with the currency the ranking was computed in', () => {
    // The column used to hardcode "KES", so a Nigerian school's converted total
    // was printed as KES and an unconvertible one was printed at parity.
    fx.topTenants = [
      { id: 'ng', name: 'Lagos Academy', country: 'Nigeria', level: 'primary', monthlyRevenue: '500000.00', currency: 'NGN', byCurrency: [{ currency: 'NGN', revenue: '500000.00' }], unconvertedCurrencies: [] },
      { id: 'gh', name: 'Accra High', country: 'Ghana', level: 'primary', monthlyRevenue: '0.00', currency: 'KES', byCurrency: [{ currency: 'GHS', revenue: '900000.00' }], unconvertedCurrencies: ['GHS'] },
    ];
    const { getByText } = wrap(<PlatformRevenueDashboard />);
    expect(getByText(/GHS not converted \(no rate\)/)).toBeTruthy();
    expect(getByText('Lagos Academy')).toBeTruthy();
    // The name-only assertion stayed green when this cell was re-hardcoded.
    // Lock the visible amount and its denomination so users are not shown the
    // right institution beside the wrong currency.
    expect(getByText('NGN 500,000')).toBeTruthy();
  });

  it('aggregates the outstanding array into total, overdue and pending counts', () => {
    const { getByText } = wrap(<PlatformRevenueDashboard />);
    // 30000 + 15000 + 5000 = 50000
    expect(getByText('KSh 50,000')).toBeTruthy();
    // days_overdue > 0 => overdue (2 rows); days_overdue <= 0 => pending (1 row)
    expect(getByText('2 overdue, 1 pending')).toBeTruthy();
  });

  it('keeps outstanding totals separate when the API returns different currencies', () => {
    fx.outstanding = [
      { tenant_id: 'usd-1', tenant_name: 'USD A', amount: '100.00', currency: 'USD', byCurrency: [], mixedCurrency: false, unconvertedCurrencies: [], due_date: '2026-01-01', days_overdue: 3, invoice_count: 1 },
      { tenant_id: 'kes-1', tenant_name: 'KES A', amount: '200.00', currency: 'KES', byCurrency: [], mixedCurrency: false, unconvertedCurrencies: [], due_date: '2026-01-02', days_overdue: 2, invoice_count: 1 },
      { tenant_id: 'usd-2', tenant_name: 'USD B', amount: '50.00', currency: 'USD', byCurrency: [], mixedCurrency: false, unconvertedCurrencies: [], due_date: '2026-01-03', days_overdue: 1, invoice_count: 1 },
    ];

    const { getByText, queryByText } = wrap(<PlatformRevenueDashboard />);

    expect(getByText('$ 150')).toBeTruthy();
    expect(getByText('KSh 200')).toBeTruthy();
    expect(queryByText('KSh 350')).toBeNull();
    expect(queryByText('$ 350')).toBeNull();
  });

  it('preserves a genuine empty outstanding response without inventing a currency total', () => {
    fx.outstanding = [];

    const { getByText, queryByTestId } = wrap(<PlatformRevenueDashboard />);

    expect(queryByTestId('errorstate')).toBeNull();
    expect(getByText('No outstanding subscription receivables.')).toBeTruthy();
    expect(getByText('0 overdue, 0 pending')).toBeTruthy();
  });

  it('suppresses growth when either compared month excludes missing-FX revenue', () => {
    fx.monthlyRevenue = [
      { month: '2026-01', revenue: '100000.00', currency: 'KES', unconvertedCurrencies: [] },
      { month: '2026-02', revenue: '120000.00', currency: 'KES', unconvertedCurrencies: ['GHS'] },
    ];

    const { getByText, queryByText } = wrap(<PlatformRevenueDashboard />);

    expect(getByText('Unavailable')).toBeTruthy();
    expect(getByText('Missing FX rates: GHS')).toBeTruthy();
    expect(queryByText('20.0%')).toBeNull();
  });
});
