import { describe, it, expect, vi } from 'vitest';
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

vi.mock('lucide-react', async (importOriginal) => {
  const mod = await importOriginal() as Record<string, unknown>;
  const mocked: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(mod)) {
    if (typeof val === 'function' && /^[A-Z]/.test(key)) {
      mocked[key] = (props: any) => <svg data-testid={'icon-' + key.toLowerCase()} {...props} />;
    } else {
      mocked[key] = val;
    }
  }
  return mocked;
});

vi.mock('recharts', () => ({ ResponsiveContainer: ({ children }: any) => <div>{children}</div>, BarChart: ({ children }: any) => <div>{children}</div>, Bar: () => null, XAxis: () => null, YAxis: () => null, CartesianGrid: () => null, Tooltip: () => null, Legend: () => null, LineChart: ({ children }: any) => <div>{children}</div>, Line: () => null, PieChart: ({ children }: any) => <div>{children}</div>, Pie: () => null, Cell: () => null, AreaChart: ({ children }: any) => <div>{children}</div>, Area: () => null, RadarChart: ({ children }: any) => <div>{children}</div>, Radar: () => null, PolarGrid: () => null, PolarAngleAxis: () => null, PolarRadiusAxis: () => null, ComposedChart: ({ children }: any) => <div>{children}</div>, Scatter: () => null }));

vi.mock('@/types/common', () => ({}));

vi.mock('@/lib/chart-colors', () => ({
  getChartColor: vi.fn()
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

import { ChurnAnalyticsCard } from '@/components/owner/billing/ChurnAnalyticsCard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('ChurnAnalyticsCard', () => {
  it('treats missing plan instances as none: 0.0% cancelled share, 0 total, 0 at risk', () => {
    const { getByText, getAllByText } = wrap(<ChurnAnalyticsCard />);
    expect(getByText('0.0%')).toBeInTheDocument();
    expect(getByText('0 total')).toBeInTheDocument();
    // Active, At Risk, and the four status rows all count zero.
    expect(getAllByText('0')).toHaveLength(6);
    expect(getByText('past_due')).toBeInTheDocument();
  });

  it('does not present fabricated monthly trends or cancellation reasons', () => {
    const plans = [
      { id: 'p1', status: 'active' },
      { id: 'p2', status: 'active' },
      { id: 'p3', status: 'cancelled' },
      { id: 'p4', status: 'past_due' },
    ];
    const { queryByText, getByText } = wrap(
      <ChurnAnalyticsCard planInstances={plans} />
    );

    expect(getByText('25.0%')).toBeTruthy();
    expect(getByText('Cancelled share')).toBeTruthy();
    expect(queryByText('Monthly Churn Trend')).toBeNull();
    expect(queryByText('Cancellation Reasons')).toBeNull();
    expect(queryByText('Price')).toBeNull();
  });
});
