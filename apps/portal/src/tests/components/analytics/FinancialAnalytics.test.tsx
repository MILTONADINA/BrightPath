import { describe, it, expect, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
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
    useLocation: () => ({
      pathname: '/',
      search: '',
      hash: '',
      state: null,
      key: 'default',
    }),
  };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' },
    roles: [{ role: 'admin' }],
    hasRole: () => true,
    isLoading: false,
    user: { id: 'u1' },
    tenantId: 't1',
    getCurrentTenantId: () => 't1',
  }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: {
    log: vi.fn(),
    error: vi.fn(),
    warn: vi.fn(),
    debug: vi.fn(),
    info: vi.fn(),
  },
}));

const advancedAnalytics = vi.fn();
vi.mock('@/hooks/useAdvancedAnalytics', () => ({
  useAdvancedAnalytics: () => advancedAnalytics(),
}));

const monthlyTrend = vi.fn();
const paymentSummary = vi.fn();
const monthlyCollected = vi.fn();
vi.mock('@/hooks/useFinanceAnalytics', () => ({
  useMonthlyRevenueTrend: () => monthlyTrend(),
  usePaymentAnalyticsSummary: () => paymentSummary(),
  useMonthlyCollectedRevenue: () => monthlyCollected(),
}));

vi.mock('@/lib/utils', () => ({
  // Honour the code argument. The previous stub ignored it and printed "KES"
  // for everything, which meant the suite could not have seen the panel
  // discarding the wire currency in the first place.
  formatCurrency: (n: number, code = 'KES') => `${code} ${n}`,
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => (
    <div data-testid="card" {...props}>
      {children}
    </div>
  ),
  CardContent: ({ children, ...props }: any) => (
    <div data-testid="cardcontent" {...props}>
      {children}
    </div>
  ),
  CardHeader: ({ children, ...props }: any) => (
    <div data-testid="cardheader" {...props}>
      {children}
    </div>
  ),
  CardTitle: ({ children, ...props }: any) => (
    <div data-testid="cardtitle" {...props}>
      {children}
    </div>
  ),
}));

vi.mock('@/components/shared/LoadingSpinner', () => ({
  LoadingSpinner: ({ children, ...props }: any) => (
    <div data-testid="loadingspinner" {...props}>
      {children}
    </div>
  ),
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title, retry }: any) => (
    <div data-testid="financial-error">
      {title}
      {retry && <button onClick={retry}>Retry</button>}
    </div>
  ),
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, ...props }: any) => (
    <div data-testid="alert" {...props}>
      {children}
    </div>
  ),
  AlertDescription: ({ children, ...props }: any) => (
    <div data-testid="alertdescription" {...props}>
      {children}
    </div>
  ),
}));

vi.mock('@/components/auth/PlanGate', () => ({
  PlanGate: ({ children, ...props }: any) => (
    <div data-testid="plangate" {...props}>
      {children}
    </div>
  ),
}));

vi.mock('@/components/analytics/TrendChart', () => ({
  TrendChart: (props: any) => (
    <div data-testid="TrendChart">
      {props.title}
      {JSON.stringify(props.data)}
      {props.data[0] ? props.valueFormatter?.(props.data[0].value) : null}
    </div>
  ),
}));

vi.mock('@/components/analytics/FeeCollectionCard', () => ({
  FeeCollectionCard: (props: any) => (
    <div data-testid="FeeCollectionCard">
      {props.children || 'FeeCollectionCard'}
    </div>
  ),
}));

vi.mock('@/components/analytics/InvoiceSummaryCard', () => ({
  InvoiceSummaryCard: (props: any) => (
    <div data-testid="InvoiceSummaryCard">
      {props.children || 'InvoiceSummaryCard'}
    </div>
  ),
}));

import { FinancialAnalytics } from '@/components/analytics/FinancialAnalytics';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );

const ok = () => {
  advancedAnalytics.mockReturnValue({
    data: { overview: { collectionRate: 64.5 }, studentRankings: [] },
    isLoading: false,
    error: null,
  });
  monthlyTrend.mockReturnValue({
    data: [
      {
        month: '2026-03',
        currency: 'KES',
        revenue: 100000,
        invoice_count: 10,
        paid_count: 8,
      },
      {
        month: '2026-04',
        currency: 'KES',
        revenue: 150000,
        invoice_count: 12,
        paid_count: 9,
      },
    ],
  });
  // `currency` is on the wire: the endpoints narrow each aggregate to ONE
  // denomination and say which. The panel used to drop it and label everything
  // with formatCurrency's KES default.
  paymentSummary.mockReturnValue({
    data: {
      currency: 'KES',
      total_collected: 500000,
      total_pending: 30000,
      total_overdue: 20000,
      collection_rate: 64.5,
      avg_payment_time_days: 3,
      payment_method_breakdown: [],
    },
  });
  monthlyCollected.mockReturnValue({
    data: {
      currency: 'KES',
      current_mrr: 275000,
      previous_mrr: 250000,
      growth_percentage: 10.5,
    },
    isLoading: false,
    error: null,
    refetch: vi.fn(),
  });
};

describe('FinancialAnalytics', () => {
  it('shows a loading spinner while the overview query is pending', () => {
    advancedAnalytics.mockReturnValue({
      data: null,
      isLoading: true,
      error: null,
    });
    monthlyTrend.mockReturnValue({ data: [] });
    paymentSummary.mockReturnValue({ data: null });
    monthlyCollected.mockReturnValue({
      data: null,
      isLoading: false,
      error: null,
    });
    wrap(<FinancialAnalytics />);
    expect(screen.getByTestId('loadingspinner')).toBeTruthy();
  });

  it('renders tenant figures from the finance hooks, not hardcoded literals', () => {
    ok();
    wrap(<FinancialAnalytics />);
    const text = document.body.textContent || '';
    // Real, tenant-derived values
    expect(text).toContain('KES 500000'); // total collected
    expect(text).toContain('64.5%'); // collection rate from overview
    expect(text).toContain('KES 30000'); // outstanding already includes overdue
    const collectedCard = screen
      .getByText('Collected This Month')
      .closest('[data-testid="card"]');
    expect(collectedCard).not.toBeNull();
    expect(
      within(collectedCard as HTMLElement).getByText('KES 275000'),
    ).toBeTruthy();
    expect(
      within(collectedCard as HTMLElement).getByText('+10.5% from last month'),
    ).toBeTruthy();
    expect(
      within(collectedCard as HTMLElement).queryByText('9 invoices paid'),
    ).toBeNull();
    // None of the fabricated placeholders survive
    expect(text).not.toContain('KES 4250000');
    expect(text).not.toContain('87.3%');
    expect(text).not.toContain('KES 620000');
    expect(text).not.toContain('KES 890000');
  });

  it('does not add the overdue subset to total outstanding a second time', () => {
    ok();
    wrap(<FinancialAnalytics />);

    const card = screen
      .getByText('Outstanding')
      .closest('[data-testid="card"]');
    expect(card).not.toBeNull();
    expect(within(card as HTMLElement).getByText('KES 30000')).toBeTruthy();
    expect(within(card as HTMLElement).queryByText('KES 50000')).toBeNull();
  });

  // The unit these figures are in comes from the server, which narrowed the
  // aggregate to one currency. Hard-coding KES labelled a Nigerian school's
  // naira revenue "KSh" on its own analytics tab.
  it('REGRESSION: labels each figure in the currency the backend summed', () => {
    ok();
    paymentSummary.mockReturnValue({
      data: {
        currency: 'NGN',
        total_collected: 500000,
        total_pending: 30000,
        total_overdue: 0,
        collection_rate: 50,
        avg_payment_time_days: 1,
        payment_method_breakdown: [],
      },
    });
    monthlyCollected.mockReturnValue({
      data: {
        currency: 'NGN',
        current_mrr: 275000,
        previous_mrr: 0,
        growth_percentage: 0,
      },
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    });
    wrap(<FinancialAnalytics />);
    const text = document.body.textContent || '';
    expect(text).toContain('NGN 500000');
    expect(text).toContain('NGN 275000');
  });

  it('feeds the trend chart with month-labelled revenue from the API', () => {
    ok();
    wrap(<FinancialAnalytics />);
    const chart = screen.getByTestId('TrendChart').textContent || '';
    expect(chart).toContain('"value":150000');
    expect(chart).toContain('Apr');
    expect(chart).toContain('Collections by Settlement Month');
    expect(chart).toContain('KES 100000');
    // Static fabricated series must be gone
    expect(chart).not.toContain('920000');
  });

  it('refuses to render a single-currency chart from mixed-currency rows', () => {
    ok();
    monthlyTrend.mockReturnValue({
      data: [
        {
          month: '2026-03',
          currency: 'KES',
          revenue: 100,
          invoice_count: 1,
          paid_count: 1,
        },
        {
          month: '2026-04',
          currency: 'NGN',
          revenue: 200,
          invoice_count: 1,
          paid_count: 1,
        },
      ],
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    });
    wrap(<FinancialAnalytics />);
    expect(
      screen.getByText('Financial analytics currency mismatch'),
    ).toBeTruthy();
    expect(screen.queryByTestId('TrendChart')).toBeNull();
  });

  it('does not render authoritative-looking totals when a finance query fails', () => {
    const retryMonthly = vi.fn();
    advancedAnalytics.mockReturnValue({
      data: { overview: { collectionRate: 64.5 } },
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    });
    monthlyTrend.mockReturnValue({
      data: undefined,
      isLoading: false,
      error: new Error('monthly endpoint failed'),
      refetch: retryMonthly,
    });
    paymentSummary.mockReturnValue({
      data: { total_collected: 500000 },
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    });
    monthlyCollected.mockReturnValue({
      data: {
        current_mrr: 275000,
        previous_mrr: 250000,
        growth_percentage: 10.5,
      },
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    });

    wrap(<FinancialAnalytics />);

    expect(screen.getByTestId('financial-error')).toBeTruthy();
    expect(screen.queryByText('Total Revenue')).toBeNull();
  });

  it('falls back to zeroes when finance data is absent', () => {
    advancedAnalytics.mockReturnValue({
      data: null,
      isLoading: false,
      error: null,
    });
    monthlyTrend.mockReturnValue({ data: [] });
    paymentSummary.mockReturnValue({ data: null });
    monthlyCollected.mockReturnValue({
      data: { current_mrr: 0, previous_mrr: 0, growth_percentage: 0 },
    });
    wrap(<FinancialAnalytics />);
    const text = document.body.textContent || '';
    // With no wire currency the panel uses the TENANT's configured formatter
    // No currency authority was returned, so use the explicit unknown-currency
    // symbol rather than inventing KES/KSh.
    expect(text).toContain('¤ 0.00');
    expect(text).toContain('0.0%');
    expect(text).toContain('Collected to date');
  });
});
