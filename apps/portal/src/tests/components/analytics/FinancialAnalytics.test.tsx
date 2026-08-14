import { describe, it, expect, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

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
  formatCurrency: (n: number) => `KES ${n}`,
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/shared/LoadingSpinner', () => ({
  LoadingSpinner: ({ children, ...props }: any) => <div data-testid="loadingspinner" {...props}>{children}</div>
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
  Alert: ({ children, ...props }: any) => <div data-testid="alert" {...props}>{children}</div>,
  AlertDescription: ({ children, ...props }: any) => <div data-testid="alertdescription" {...props}>{children}</div>
}));

vi.mock('@/components/auth/PlanGate', () => ({
  PlanGate: ({ children, ...props }: any) => <div data-testid="plangate" {...props}>{children}</div>
}));

vi.mock('@/components/analytics/TrendChart', () => ({
  TrendChart: (props: any) => <div data-testid="TrendChart">{props.title}{JSON.stringify(props.data)}</div>
}));

vi.mock('@/components/analytics/FeeCollectionCard', () => ({
  FeeCollectionCard: (props: any) => <div data-testid="FeeCollectionCard">{props.children || 'FeeCollectionCard'}</div>
}));

vi.mock('@/components/analytics/InvoiceSummaryCard', () => ({
  InvoiceSummaryCard: (props: any) => <div data-testid="InvoiceSummaryCard">{props.children || 'InvoiceSummaryCard'}</div>
}));

import { FinancialAnalytics } from '@/components/analytics/FinancialAnalytics';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const ok = () => {
  advancedAnalytics.mockReturnValue({ data: { overview: { collectionRate: 64.5 }, studentRankings: [] }, isLoading: false, error: null });
  monthlyTrend.mockReturnValue({ data: [
    { month: '2026-03', revenue: 100000, invoice_count: 10, paid_count: 8 },
    { month: '2026-04', revenue: 150000, invoice_count: 12, paid_count: 9 },
  ] });
  paymentSummary.mockReturnValue({ data: { total_collected: 500000, total_pending: 30000, total_overdue: 20000, collection_rate: 64.5, avg_payment_time_days: 3, payment_method_breakdown: [] } });
  monthlyCollected.mockReturnValue({ data: { current_mrr: 275000, previous_mrr: 250000, growth_percentage: 10.5 }, isLoading: false, error: null, refetch: vi.fn() });
};

describe('FinancialAnalytics', () => {
  it('shows a loading spinner while the overview query is pending', () => {
    advancedAnalytics.mockReturnValue({ data: null, isLoading: true, error: null });
    monthlyTrend.mockReturnValue({ data: [] });
    paymentSummary.mockReturnValue({ data: null });
    monthlyCollected.mockReturnValue({ data: null, isLoading: false, error: null });
    wrap(<FinancialAnalytics />);
    expect(screen.getByTestId('loadingspinner')).toBeTruthy();
  });

  it('renders tenant figures from the finance hooks, not hardcoded literals', () => {
    ok();
    wrap(<FinancialAnalytics />);
    const text = document.body.textContent || '';
    // Real, tenant-derived values
    expect(text).toContain('KES 500000'); // total collected
    expect(text).toContain('64.5%');      // collection rate from overview
    expect(text).toContain('KES 30000');  // outstanding already includes overdue
    const collectedCard = screen.getByText('Collected This Month').closest('[data-testid="card"]');
    expect(collectedCard).not.toBeNull();
    expect(within(collectedCard as HTMLElement).getByText('KES 275000')).toBeTruthy();
    expect(within(collectedCard as HTMLElement).getByText('+10.5% from last month')).toBeTruthy();
    expect(within(collectedCard as HTMLElement).queryByText('9 invoices paid')).toBeNull();
    // None of the fabricated placeholders survive
    expect(text).not.toContain('KES 4250000');
    expect(text).not.toContain('87.3%');
    expect(text).not.toContain('KES 620000');
    expect(text).not.toContain('KES 890000');
  });

  it('does not add the overdue subset to total outstanding a second time', () => {
    ok();
    wrap(<FinancialAnalytics />);

    const card = screen.getByText('Outstanding').closest('[data-testid="card"]');
    expect(card).not.toBeNull();
    expect(within(card as HTMLElement).getByText('KES 30000')).toBeTruthy();
    expect(within(card as HTMLElement).queryByText('KES 50000')).toBeNull();
  });

  it('feeds the trend chart with month-labelled revenue from the API', () => {
    ok();
    wrap(<FinancialAnalytics />);
    const chart = screen.getByTestId('TrendChart').textContent || '';
    expect(chart).toContain('"value":150000');
    expect(chart).toContain('Apr');
    expect(chart).toContain('Collections by Invoice Issue Month');
    // Static fabricated series must be gone
    expect(chart).not.toContain('920000');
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
      data: { current_mrr: 275000, previous_mrr: 250000, growth_percentage: 10.5 },
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    });

    wrap(<FinancialAnalytics />);

    expect(screen.getByTestId('financial-error')).toBeTruthy();
    expect(screen.queryByText('Total Revenue')).toBeNull();
  });

  it('falls back to zeroes when finance data is absent', () => {
    advancedAnalytics.mockReturnValue({ data: null, isLoading: false, error: null });
    monthlyTrend.mockReturnValue({ data: [] });
    paymentSummary.mockReturnValue({ data: null });
    monthlyCollected.mockReturnValue({ data: { current_mrr: 0, previous_mrr: 0, growth_percentage: 0 } });
    wrap(<FinancialAnalytics />);
    const text = document.body.textContent || '';
    expect(text).toContain('KES 0');
    expect(text).toContain('0.0%');
    expect(text).toContain('Collected to date');
  });
});
