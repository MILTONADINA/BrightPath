import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

const fetchGradeDistributionChartData = vi.fn();
vi.mock('@/lib/api/analytics', () => ({
  fetchGradeDistributionChartData: (...args: unknown[]) => fetchGradeDistributionChartData(...args),
}));

// Capture what recharts <BarChart data> receives so we can assert real data flows in.
let lastBarChartData: unknown = undefined;
vi.mock('recharts', () => ({
  ResponsiveContainer: ({ children }: any) => <div>{children}</div>,
  BarChart: ({ data, children }: any) => { lastBarChartData = data; return <div data-testid="barchart">{children}</div>; },
  Bar: () => <div data-testid="bar" />,
  XAxis: () => null,
  YAxis: () => null,
  CartesianGrid: () => null,
  Tooltip: () => null,
}));

import { GradeDistributionChart } from '@/components/analytics/GradeDistributionChart';

const newQc = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={newQc()}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('GradeDistributionChart (analytics)', () => {
  beforeEach(() => {
    lastBarChartData = undefined;
    fetchGradeDistributionChartData.mockReset();
  });

  it('renders real fetched distribution data instead of hardcoded values', async () => {
    const real = [
      { grade: 'A', count: 7 },
      { grade: 'B', count: 3 },
    ];
    fetchGradeDistributionChartData.mockResolvedValue(real);

    wrap(<GradeDistributionChart />);

    await waitFor(() => {
      expect(fetchGradeDistributionChartData).toHaveBeenCalled();
      expect(lastBarChartData).toEqual(real);
    });
    // The old fabricated array (A:45, B:120, C:85, D:30, F:12) must not appear.
    expect(lastBarChartData).not.toEqual([
      { grade: 'A', count: 45 },
      { grade: 'B', count: 120 },
      { grade: 'C', count: 85 },
      { grade: 'D', count: 30 },
      { grade: 'F', count: 12 },
    ]);
  });

  it('shows an empty state when the tenant has no grade data', async () => {
    fetchGradeDistributionChartData.mockResolvedValue([]);

    wrap(<GradeDistributionChart />);

    await waitFor(() => expect(screen.getByText('No grade data available')).toBeTruthy());
    expect(screen.queryByTestId('barchart')).toBeNull();
  });

  it('shows a retryable failure instead of the genuine empty state', async () => {
    fetchGradeDistributionChartData.mockRejectedValue(new Error('grade read failed'));
    wrap(<GradeDistributionChart />);
    await waitFor(() => expect(screen.getByText('Grade distribution unavailable')).toBeTruthy());
    expect(screen.queryByText('No grade data available')).toBeNull();
  });
});
