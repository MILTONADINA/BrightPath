import { describe, it, expect, vi } from 'vitest';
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

const getDashboardStatsMock = vi.fn();
vi.mock('@/lib/api/analytics', () => ({
  getDashboardStats: () => getDashboardStatsMock(),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

import AnalyticsStats from '@/components/analytics/AnalyticsStats';

const wrap = (ui: React.ReactElement) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
  );
};

describe('AnalyticsStats', () => {
  it('reads dashboard stats once and labels every missing figure instead of inventing zeros', async () => {
    getDashboardStatsMock.mockResolvedValue({});
    const { findByText, getByText } = wrap(<AnalyticsStats />);
    expect(await findByText('Revenue unavailable')).toBeTruthy();
    expect(getByText('Not available')).toBeTruthy();
    expect(getDashboardStatsMock).toHaveBeenCalledTimes(1);
  });

  it('shows Not available, never 0%, when attendanceRate is withheld (INV-TENANCY-020)', async () => {
    getDashboardStatsMock.mockResolvedValue({ totalStudents: 4, attendanceRate: null, passRate: 60 });
    const { findByText, queryByText } = wrap(<AnalyticsStats />);
    expect(await findByText('60%')).toBeTruthy(); // payload loaded
    expect(queryByText('Not available')).toBeTruthy();
    expect(queryByText('0%')).toBeNull();
  });

  it('formats revenue from the backend payload without crashing', async () => {
    getDashboardStatsMock.mockResolvedValue({
      totalStudents: 100,
      attendanceRate: 90,
      collectionRate: 70,
      passRate: 75,
      revenue: '1234567.00',
      currency: 'USD',
    });
    const { findByText } = wrap(<AnalyticsStats />);
    expect(await findByText('$ 1,234,567')).toBeTruthy();
    expect(await findByText('75%')).toBeTruthy();
    expect(await findByText('90%')).toBeTruthy();
  });

  it('reports unavailable instead of zeroed stat tiles when the read fails', async () => {
    getDashboardStatsMock.mockRejectedValueOnce(new Error('analytics stats 500'));

    wrap(<AnalyticsStats />);

    await waitFor(() => expect(screen.getByText(/Statistics unavailable/)).toBeInTheDocument());
    expect(screen.queryByText('0%')).not.toBeInTheDocument();
    expect(screen.queryByText('$0')).not.toBeInTheDocument();
    expect(screen.queryByText('Total Students')).not.toBeInTheDocument();
  });

  it('reports unavailable instead of zeroed stat tiles when the body is empty', async () => {
    getDashboardStatsMock.mockRejectedValueOnce(
      new Error('Analytics statistics unavailable'),
    );

    wrap(<AnalyticsStats />);

    await waitFor(() => expect(screen.getByText(/Statistics unavailable/)).toBeInTheDocument());
    expect(screen.queryByText('0%')).not.toBeInTheDocument();
    expect(screen.queryByText('$0')).not.toBeInTheDocument();
  });

  it('does not crash when the backend omits revenue/passRate (regression)', async () => {
    // The legacy backend payload had no revenue/passRate keys; the unguarded
    // `stats.revenue.toLocaleString()` used to throw a TypeError here.
    getDashboardStatsMock.mockResolvedValue({
      totalStudents: 5,
      attendanceRate: 88,
      collectionRate: 50,
    });
    const { findByText } = wrap(<AnalyticsStats />);
    expect(await findByText('Revenue unavailable')).toBeTruthy();
    expect(await findByText('0%')).toBeTruthy();
  });
});
