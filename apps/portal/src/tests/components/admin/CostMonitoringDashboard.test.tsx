import { beforeEach, describe, it, expect, vi } from 'vitest';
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

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

const fetchCostMetricsMock = vi.fn();
vi.mock('@/lib/api/admin', () => ({
  COST_METRICS_AVAILABLE: true,
  fetchCostMetrics: () => fetchCostMetricsMock(),
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, ...props }: any) => <div data-testid="alert" {...props}>{children}</div>,
  AlertDescription: ({ children, ...props }: any) => <div data-testid="alertdescription" {...props}>{children}</div>
}));

vi.mock('@/components/ui/skeleton', () => ({
  Skeleton: ({ children, ...props }: any) => <div data-testid="skeleton" {...props}>{children}</div>
}));

vi.mock('@/components/admin/CostMetricCard', () => ({
  CostMetricCard: (props: any) => <div data-testid="CostMetricCard">{props.children || 'CostMetricCard'}</div>
}));

import { CostMonitoringDashboard } from '@/components/admin/CostMonitoringDashboard';

const wrap = (ui: React.ReactElement) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
  );
};

const exactMetrics = {
  apiRequests: { current: 100, estimated: 200, limit: 500000 },
  databaseSize: { current: 2, estimated: 2, limit: 8192 },
  storage: { current: 10, estimated: 10, limit: 102400 },
  realtimeConnections: { current: 0, estimated: 0, limit: 200 },
  estimatedMonthlyCost: '25.00',
  costBreakdown: {
    database: '0.00',
    storage: '0.00',
    api: '0.00',
    realtime: '0.00',
  },
};

describe('CostMonitoringDashboard', () => {
  beforeEach(() => fetchCostMetricsMock.mockReset());

  it('renders CostMonitoringDashboard without crashing', () => {
    fetchCostMetricsMock.mockResolvedValue(exactMetrics);
    const { container } = wrap(<CostMonitoringDashboard />);
    expect(container).toBeTruthy();
  });

  it('renders exact-string cost metrics returned by the backend', async () => {
    fetchCostMetricsMock.mockResolvedValue(exactMetrics);
    wrap(<CostMonitoringDashboard />);

    expect(await screen.findByText('$ 25')).toBeTruthy();
    expect(fetchCostMetricsMock).toHaveBeenCalledTimes(1);
  });
});
