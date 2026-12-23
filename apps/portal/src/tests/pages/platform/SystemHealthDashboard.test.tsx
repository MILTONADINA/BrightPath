import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import type { SystemHealthMetric } from '@/hooks/useSystemHealth';

const hook = vi.hoisted(() => ({
  metrics: undefined as unknown,
  isLoading: false,
  error: null as Error | null,
  calls: [] as unknown[][],
}));

vi.mock('@/hooks/useSystemHealth', () => ({
  useSystemHealth: (...args: unknown[]) => {
    hook.calls.push(args);
    return { metrics: hook.metrics, isLoading: hook.isLoading, error: hook.error };
  },
}));

import SystemHealthDashboard from '@/pages/platform/SystemHealthDashboard';

const minutesAgo = (m: number) => new Date(Date.now() - m * 60_000).toISOString();
const metric = (over: Partial<SystemHealthMetric> & Pick<SystemHealthMetric, 'id' | 'metric_type' | 'value' | 'unit'>): SystemHealthMetric => ({
  tenant_id: 'platform',
  metadata: {},
  recorded_at: minutesAgo(5),
  created_at: minutesAgo(5),
  ...over,
});

const cpuOld = metric({ id: 'm-cpu-old', metric_type: 'cpu', value: 40, unit: '%', recorded_at: minutesAgo(120) });
const cpuNew = metric({ id: 'm-cpu-new', metric_type: 'cpu', value: 92, unit: '%', recorded_at: minutesAgo(2) });
const memory = metric({ id: 'm-mem', metric_type: 'memory', value: 80, unit: '%' });
const latency = metric({ id: 'm-lat', metric_type: 'api_latency', value: 120, unit: 'ms' });

// A summary card is the Paper whose text starts with the metric title.
const summaryCard = (title: string) => {
  const card = screen
    .getAllByText(title)
    .map((el) => el.closest('.MuiPaper-root'))
    .find((el) => el?.textContent?.startsWith(title));
  if (!(card instanceof HTMLElement)) throw new Error(`no card for ${title}`);
  return card;
};

beforeEach(() => {
  hook.metrics = undefined;
  hook.isLoading = false;
  hook.error = null;
  hook.calls = [];
});

describe('SystemHealthDashboard', () => {
  it('reads platform-wide health with no tenant scope', () => {
    hook.metrics = [];
    render(<SystemHealthDashboard />);
    expect(hook.calls[0]).toEqual([]);
  });

  it('shows only a progress indicator while metrics load', () => {
    hook.isLoading = true;
    render(<SystemHealthDashboard />);
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'System Health' })).toBeNull();
  });

  it('shows the failure state, never "no metrics", when the read fails', () => {
    hook.error = new Error('health read failed');
    render(<SystemHealthDashboard />);
    expect(screen.getByText('Failed to load')).toBeInTheDocument();
    expect(screen.queryByText('No health metrics available')).toBeNull();
    expect(screen.queryByText('No metrics recorded yet')).toBeNull();
  });

  it('shows both empty messages and no resource usage when nothing was recorded', () => {
    hook.metrics = [];
    render(<SystemHealthDashboard />);
    expect(screen.getByRole('heading', { name: 'System Health' })).toBeInTheDocument();
    expect(screen.getByText('No health metrics available')).toBeInTheDocument();
    expect(screen.getByText('No metrics recorded yet')).toBeInTheDocument();
    expect(screen.queryByText('Resource Usage')).toBeNull();
  });

  it('treats a non-array payload as empty instead of crashing', () => {
    hook.metrics = { data: [cpuNew] };
    render(<SystemHealthDashboard />);
    expect(screen.getByText('No health metrics available')).toBeInTheDocument();
  });

  it('summarises only the latest reading per metric type with its threshold status', () => {
    hook.metrics = [cpuOld, cpuNew, memory, latency];
    render(<SystemHealthDashboard />);
    const cpu = summaryCard('cpu');
    expect(within(cpu).getByText('92')).toBeInTheDocument();
    expect(within(cpu).getByText('Critical')).toBeInTheDocument();
    expect(within(cpu).queryByText('40')).toBeNull();
    expect(within(summaryCard('memory')).getByText('Warning')).toBeInTheDocument();
    const lat = summaryCard('api latency');
    expect(within(lat).getByText('120')).toBeInTheDocument();
    expect(within(lat).getByText('ms')).toBeInTheDocument();
    expect(within(lat).getByText('Healthy')).toBeInTheDocument();
  });

  it('shows resource usage bars for cpu and memory at their latest values', () => {
    hook.metrics = [cpuOld, cpuNew, memory, latency];
    render(<SystemHealthDashboard />);
    const usage = screen.getByText('Resource Usage').closest('.MuiPaper-root');
    if (!(usage instanceof HTMLElement)) throw new Error('no usage card');
    const bars = within(usage).getAllByRole('progressbar');
    expect(bars.map((b) => b.getAttribute('aria-valuenow'))).toEqual(['92', '80']);
    expect(within(usage).getByText('92%')).toBeInTheDocument();
    expect(within(usage).getByText('80%')).toBeInTheDocument();
    expect(within(usage).queryByText(/latency/)).toBeNull();
  });

  it('lists every recorded metric row with value, unit and status', () => {
    hook.metrics = [cpuOld, cpuNew, memory, latency];
    render(<SystemHealthDashboard />);
    const table = screen.getByRole('table');
    const rows = within(table).getAllByRole('row').slice(1);
    expect(rows).toHaveLength(4);
    expect(within(rows[0]).getByText('40')).toBeInTheDocument();
    expect(within(rows[0]).getByText('Healthy')).toBeInTheDocument();
    expect(within(rows[1]).getByText('Critical')).toBeInTheDocument();
    expect(within(rows[3]).getByText('api latency')).toBeInTheDocument();
  });

  it('caps the recent metrics table at 20 rows', () => {
    hook.metrics = Array.from({ length: 25 }, (_, i) => metric({ id: `m-${i}`, metric_type: 'database', value: i, unit: 'conn' }));
    render(<SystemHealthDashboard />);
    expect(within(screen.getByRole('table')).getAllByRole('row')).toHaveLength(21);
    expect(within(summaryCard('database')).getByText('Normal')).toBeInTheDocument();
  });
});
