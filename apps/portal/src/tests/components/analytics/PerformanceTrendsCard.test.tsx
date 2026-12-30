import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const trends = vi.hoisted(() => ({
  data: undefined as PerformanceTrend[] | undefined,
  isLoading: true,
  error: null as Error | null,
  chartProps: [] as { title: string; data: { month: string; value: number }[] }[],
}));
vi.mock('@/hooks/useAdvancedAnalytics', () => ({
  usePerformanceTrends: () => ({ data: trends.data, isLoading: trends.isLoading, error: trends.error })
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

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, ...props }: any) => <div data-testid="alert" {...props}>{children}</div>,
  AlertDescription: ({ children, ...props }: any) => <div data-testid="alertdescription" {...props}>{children}</div>
}));

vi.mock('@/components/auth/PlanGate', () => ({
  PlanGate: ({ children, ...props }: any) => <div data-testid="plangate" {...props}>{children}</div>
}));

vi.mock('@/components/analytics/TrendChart', () => ({
  TrendChart: (props: { title: string; data: { month: string; value: number }[] }) => {
    trends.chartProps.push(props);
    return <div data-testid="TrendChart">{props.title}</div>;
  }
}));

import { PerformanceTrendsCard } from '@/components/analytics/PerformanceTrendsCard';
import type { PerformanceTrend } from '@/hooks/useAdvancedAnalytics';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('PerformanceTrendsCard', () => {
  beforeEach(() => {
    trends.data = undefined;
    trends.isLoading = true;
    trends.error = null;
    trends.chartProps = [];
  });

  it('shows only the spinner while trends load', () => {
    wrap(<PerformanceTrendsCard />);
    expect(screen.getByTestId('loadingspinner')).toBeInTheDocument();
    expect(screen.queryByTestId('TrendChart')).toBeNull();
  });

  it('shows the failure alert instead of a chart when the read fails', () => {
    trends.isLoading = false;
    trends.error = new Error('trends offline');
    wrap(<PerformanceTrendsCard />);
    expect(screen.getByText('Failed to load performance trends')).toBeInTheDocument();
    expect(screen.queryByTestId('TrendChart')).toBeNull();
  });

  it('charts a course\'s dated scores as month/value points behind the advanced-analytics plan gate', () => {
    trends.isLoading = false;
    trends.data = [
      { courseName: 'Maths', courseId: 'c1', average: 70, dates: ['Jan', 'Feb', 'Mar'], scores: [65, 75, 80], trend: 'improving' },
    ];
    wrap(<PerformanceTrendsCard />);
    expect(screen.getByTestId('plangate')).toHaveAttribute('featureKey', 'advanced_analytics');
    expect(screen.getByText('Performance Trends')).toBeInTheDocument();
    const last = trends.chartProps[trends.chartProps.length - 1];
    expect(last.title).toBe('Academic Performance Over Time');
    expect(last.data).toEqual([
      { month: 'Jan', value: 65 },
      { month: 'Feb', value: 75 },
      { month: 'Mar', value: 80 },
    ]);
  });
});
