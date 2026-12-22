import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { format, subMonths } from 'date-fns';
import type { PlanInstance, TenantSummary } from '@/lib/api/financial/subscriptions';

type ChartProps = { data?: object[]; children?: ReactNode };

const state = vi.hoisted(() => ({
  subscriptions: undefined as PlanInstance[] | undefined,
  tenants: undefined as TenantSummary[] | undefined,
  isLoading: false,
  error: null as Error | null,
}));

vi.mock('@/hooks/useSubscriptionAnalytics', () => ({
  useChurnAnalytics: () => ({
    subscriptions: state.subscriptions,
    tenants: state.tenants,
    isLoading: state.isLoading,
    error: state.error,
    retry: vi.fn(),
  }),
}));

// jsdom has no layout, so recharts draws nothing; expose each chart's data series instead.
vi.mock('recharts', () => {
  const series = (testId: string) =>
    function Chart({ data }: ChartProps) {
      return (
        <ul data-testid={testId}>
          {(data ?? []).map((point, i) => (
            <li key={i}>{JSON.stringify(point)}</li>
          ))}
        </ul>
      );
    };
  const none = () => null;
  return {
    ResponsiveContainer: ({ children }: ChartProps) => <div>{children}</div>,
    LineChart: series('trend-chart'),
    BarChart: series('funnel-chart'),
    Line: none,
    Bar: none,
    XAxis: none,
    YAxis: none,
    CartesianGrid: none,
    Tooltip: none,
    Legend: none,
  };
});

vi.mock('@/components/DashboardLayout', () => ({
  DashboardLayout: ({ children }: { children: ReactNode }) => <div data-testid="layout">{children}</div>,
}));

import ChurnAnalysisDashboard from '@/pages/platform/ChurnAnalysisDashboard';

const now = new Date();
const iso = (monthsAgo: number) => subMonths(now, monthsAgo).toISOString();
const month = (monthsAgo: number) => format(subMonths(now, monthsAgo), 'MMM');

const plan = (over: Partial<PlanInstance> & Pick<PlanInstance, 'id' | 'status' | 'start_date'>): PlanInstance => ({
  tenant_id: `t-${over.id}`,
  plan_id: 'p-basic',
  plan_name: 'Basic',
  ...over,
});
const tenant = (id: string, status: TenantSummary['status']): TenantSummary => ({
  id,
  name: `School ${id}`,
  status,
  created_at: iso(3),
});

function card(title: string) {
  const el = screen.getByText(title).closest('.MuiPaper-root');
  if (!(el instanceof HTMLElement)) throw new Error(`no card for ${title}`);
  return el;
}

function points(testId: string) {
  return within(screen.getByTestId(testId))
    .getAllByRole('listitem')
    .map((li) => JSON.parse(li.textContent ?? '{}'));
}

beforeEach(() => {
  state.subscriptions = [
    plan({ id: 's1', status: 'active', start_date: iso(0) }),
    plan({ id: 's2', status: 'cancelled', start_date: iso(2), end_date: iso(1) }),
    plan({ id: 's3', status: 'expired', start_date: iso(10), end_date: iso(0) }),
  ];
  state.tenants = [tenant('a', 'active'), tenant('b', 'active'), tenant('c', 'active'), tenant('d', 'suspended')];
  state.isLoading = false;
  state.error = null;
});

describe('ChurnAnalysisDashboard', () => {
  it('shows only a progress indicator while analytics load', () => {
    state.isLoading = true;
    render(<ChurnAnalysisDashboard />);
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Churn Analysis' })).toBeNull();
  });

  it('shows the load-failure state instead of zeroed metrics when a read fails', () => {
    state.error = new Error('plan instances read failed');
    render(<ChurnAnalysisDashboard />);
    expect(screen.getByText('Failed to load')).toBeInTheDocument();
    expect(screen.queryByText('Churn Rate')).toBeNull();
  });

  it('derives active plans, active tenants and cancellations from the fetched data', () => {
    render(<ChurnAnalysisDashboard />);
    expect(screen.getByRole('heading', { name: 'Churn Analysis' })).toBeInTheDocument();
    expect(within(card('Active Plans')).getByText('1')).toBeInTheDocument();
    expect(within(card('Active')).getByText('3')).toBeInTheDocument();
    expect(within(card('Churned')).getByText('1')).toBeInTheDocument();
  });

  it('buckets the last six months of plan starts and churn (cancelled or expired) by month', () => {
    render(<ChurnAnalysisDashboard />);
    const trend = points('trend-chart');
    expect(trend.map((p) => p.month)).toEqual([5, 4, 3, 2, 1, 0].map(month));
    expect(trend[5]).toEqual({ month: month(0), newSignups: 1, activeStarts: 1, churned: 1 });
    expect(trend[4]).toEqual({ month: month(1), newSignups: 0, activeStarts: 0, churned: 1 });
    expect(trend[3]).toEqual({ month: month(2), newSignups: 1, activeStarts: 0, churned: 0 });
    expect(trend.slice(0, 3).every((p) => p.newSignups === 0 && p.churned === 0)).toBe(true);
  });

  it('builds the funnel from real tenant and plan counts', () => {
    render(<ChurnAnalysisDashboard />);
    expect(points('funnel-chart')).toEqual([
      { stage: 'Signups', value: 4 },
      { stage: 'Active plans', value: 1 },
      { stage: 'Active tenants', value: 3 },
    ]);
  });

  it('shows 0% churn and an all-zero trend when there are no tenants or plans', () => {
    state.subscriptions = [];
    state.tenants = [];
    render(<ChurnAnalysisDashboard />);
    expect(within(card('Churn Rate')).getByText('0%')).toBeInTheDocument();
    expect(points('trend-chart').every((p) => p.newSignups === 0 && p.churned === 0)).toBe(true);
  });

  it('states honestly that no churn-reason data is collected', () => {
    render(<ChurnAnalysisDashboard />);
    expect(screen.getByText('No churn-reason data collected yet')).toBeInTheDocument();
  });
});
