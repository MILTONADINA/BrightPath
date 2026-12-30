import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

type Snapshot = { snapshot_date: string; active_students: number; active_staff: number; storage_used_mb: number };
type ChartPoint = { month: string; students: number; staff: number; storage: number };

const st = vi.hoisted(() => ({
  fetchUsageHistory: vi.fn(),
  chartData: [] as ChartPoint[][],
}));

vi.mock('@/lib/api/owner', () => ({ fetchUsageHistory: st.fetchUsageHistory }));

// Recharts cannot lay out in jsdom (zero-size container), so capture what the chart is given.
vi.mock('recharts', () => ({
  ResponsiveContainer: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  LineChart: ({ data, children }: { data: ChartPoint[]; children: React.ReactNode }) => {
    st.chartData.push(data);
    return <figure aria-label="Usage trends chart">{children}</figure>;
  },
  Line: ({ name, dataKey, yAxisId }: { name: string; dataKey: string; yAxisId: string }) => (
    <span data-series={dataKey} data-axis={yAxisId}>{name}</span>
  ),
  XAxis: () => null,
  YAxis: () => null,
  CartesianGrid: () => null,
  Tooltip: () => null,
  Legend: () => null,
}));

import { UsageHistoryChart } from '@/components/owner/usage/UsageHistoryChart';

const history: Snapshot[] = [
  { snapshot_date: '2026-07-01', active_students: 410, active_staff: 32, storage_used_mb: 1536 },
  { snapshot_date: '2026-08-01', active_students: 0, active_staff: 0, storage_used_mb: 0 },
];

function renderIt(organizationId = 'org-7') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <UsageHistoryChart organizationId={organizationId} />
    </QueryClientProvider>,
  );
}

const lastData = () => st.chartData[st.chartData.length - 1];

beforeEach(() => {
  st.fetchUsageHistory.mockReset().mockResolvedValue(history);
  st.chartData = [];
});

describe('UsageHistoryChart', () => {
  it('fetches usage history for the given organization', async () => {
    renderIt();
    await waitFor(() => expect(st.fetchUsageHistory).toHaveBeenCalledWith('org-7'));
  });

  it('does not fetch without an organization id', () => {
    renderIt('');
    expect(st.fetchUsageHistory).not.toHaveBeenCalled();
  });

  it('shows the title but no chart while loading', () => {
    st.fetchUsageHistory.mockReturnValue(new Promise<Snapshot[]>(() => undefined));
    renderIt();
    expect(screen.getByText('Usage Trends')).toBeInTheDocument();
    expect(screen.queryByRole('figure', { name: 'Usage trends chart' })).toBeNull();
  });

  it('plots students and staff on the left axis and storage in GB on the right, one point per month', async () => {
    renderIt();
    await waitFor(() => expect(lastData()).toHaveLength(2));
    expect(lastData()).toEqual([
      { month: 'Jul', students: 410, staff: 32, storage: 1.5 },
      { month: 'Aug', students: 0, staff: 0, storage: 0 },
    ]);
    expect(screen.getByText('Students')).toHaveAttribute('data-axis', 'left');
    expect(screen.getByText('Staff')).toHaveAttribute('data-axis', 'left');
    expect(screen.getByText('Storage (GB)')).toHaveAttribute('data-axis', 'right');
    expect(screen.getByText('Storage (GB)')).toHaveAttribute('data-series', 'storage');
  });

});
