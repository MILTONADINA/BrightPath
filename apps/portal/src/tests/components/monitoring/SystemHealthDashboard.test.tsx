import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactElement } from 'react';

interface Metric { metric_type: string; unit: string; value: number; recorded_at: string }

const mocks = vi.hoisted(() => ({
  isPlatformAdmin: true,
  health: { metrics: undefined as Metric[] | undefined, isLoading: false, error: null as Error | null },
  healthArgs: [] as Array<string | undefined>,
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ hasRole: (r: string) => r === 'platform_admin' && mocks.isPlatformAdmin }),
}));
vi.mock('@/hooks/useSystemHealth', () => ({
  useSystemHealth: (tenantId?: string) => {
    mocks.healthArgs.push(tenantId);
    return mocks.health;
  },
}));

import { SystemHealthDashboard } from '@/components/monitoring/SystemHealthDashboard';

const wrap = (ui: ReactElement) =>
  render(<QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>);

describe('SystemHealthDashboard', () => {
  beforeEach(() => {
    mocks.isPlatformAdmin = true;
    mocks.health = { metrics: [], isLoading: false, error: null };
    mocks.healthArgs = [];
  });

  it('refuses non-platform-admins without reading health metrics', () => {
    mocks.isPlatformAdmin = false;
    wrap(<SystemHealthDashboard />);
    expect(screen.getByText('Platform access required')).toBeInTheDocument();
    expect(mocks.healthArgs).toEqual([]);
  });

  it('shows the loading text while metrics load, for the given tenant', () => {
    mocks.health = { metrics: undefined, isLoading: true, error: null };
    wrap(<SystemHealthDashboard tenantId="t9" />);
    expect(screen.getByText('Loading system health metrics...')).toBeInTheDocument();
    expect(mocks.healthArgs[0]).toBe('t9');
  });

  it('shows the unavailable error when the metrics read fails', () => {
    mocks.health = { metrics: undefined, isLoading: false, error: new Error('down') };
    wrap(<SystemHealthDashboard />);
    expect(screen.getByText('System health unavailable')).toBeInTheDocument();
  });

  it('shows the no-snapshot message for an empty metric list', () => {
    wrap(<SystemHealthDashboard />);
    expect(screen.getByText('No platform health snapshot is available.')).toBeInTheDocument();
  });

  it('uses the latest database metric and the table count', () => {
    mocks.health = {
      metrics: [
        { metric_type: 'database', unit: 'disconnected', value: 0, recorded_at: '2026-03-01T08:00:00Z' },
        { metric_type: 'database', unit: 'connected', value: 1, recorded_at: '2026-03-01T09:00:00Z' },
        { metric_type: 'table_count', unit: 'tables', value: 1234, recorded_at: '2026-03-01T09:00:00Z' },
      ],
      isLoading: false,
      error: null,
    };
    wrap(<SystemHealthDashboard />);
    expect(screen.getByText('Connected')).toBeInTheDocument();
    expect(screen.queryByText('Disconnected')).toBeNull();
    expect(screen.getByText((1234).toLocaleString())).toBeInTheDocument();
  });
});
