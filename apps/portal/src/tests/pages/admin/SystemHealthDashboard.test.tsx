import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';

interface MetricFixture { id: string; metric_type: string; value: number; unit: string; recorded_at: string }

const h = vi.hoisted(() => ({
  metrics: [] as MetricFixture[],
  isLoading: false,
  error: null as Error | null,
}));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));
vi.mock('@/hooks/useSystemHealth', () => ({
  useSystemHealth: () => ({ metrics: h.metrics, isLoading: h.isLoading, error: h.error }),
}));

import SystemHealthDashboard from '@/pages/admin/SystemHealthDashboard';

const cardText = (label: string) => screen.getByText(label).parentElement?.parentElement?.textContent;

describe('SystemHealthDashboard', () => {
  beforeEach(() => {
    h.metrics = [];
    h.isLoading = false;
    h.error = null;
  });

  it('shows a progress indicator while metrics load', () => {
    h.isLoading = true;
    render(<SystemHealthDashboard />);
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
    expect(screen.queryByText('System Health')).not.toBeInTheDocument();
  });

  it('shows "Failed to load" when the health read fails', () => {
    h.error = new Error('denied');
    render(<SystemHealthDashboard />);
    expect(screen.getByText('Failed to load')).toBeInTheDocument();
    expect(screen.queryByText('No metrics')).not.toBeInTheDocument();
  });

  it('shows the "No metrics" empty state when nothing was recorded', () => {
    render(<SystemHealthDashboard />);
    expect(screen.getByText('No metrics')).toBeInTheDocument();
    expect(screen.getByText('0 metrics recorded')).toBeInTheDocument();
  });

  it('shows the latest value per metric type in the cards and one table row per metric', () => {
    h.metrics = [
      { id: 'a', metric_type: 'cpu_usage', value: 42, unit: '%', recorded_at: '2026-03-01T10:00:00Z' },
      { id: 'b', metric_type: 'memory_usage', value: 71, unit: '%', recorded_at: '2026-03-01T10:00:00Z' },
      { id: 'c', metric_type: 'disk_usage', value: 88, unit: '%', recorded_at: '2026-03-01T10:00:00Z' },
      { id: 'd', metric_type: 'response_latency', value: 180, unit: 'ms', recorded_at: '2026-03-01T10:00:00Z' },
    ];
    render(<SystemHealthDashboard />);
    expect(cardText('CPU Usage')).toBe('CPU Usage42%');
    expect(cardText('Memory Usage')).toBe('Memory Usage71%');
    expect(cardText('Disk Usage')).toBe('Disk Usage88%');
    expect(cardText('Latency')).toBe('Latency180ms');
    expect(screen.getByText('4 metrics recorded')).toBeInTheDocument();
    const rows = within(screen.getByRole('table')).getAllByRole('row').slice(1);
    expect(rows.map((r) => within(r).getAllByRole('cell')[1].textContent)).toEqual(['cpu_usage', 'memory_usage', 'disk_usage', 'response_latency']);
  });
});
