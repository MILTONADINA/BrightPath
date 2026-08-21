import { describe, it, expect, vi } from 'vitest';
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
  // Honest-degrade flag is OFF until the GET /admin/cost-metrics route ships.
  COST_METRICS_AVAILABLE: false,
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

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('CostMonitoringDashboard', () => {
  it('renders CostMonitoringDashboard without crashing', () => {
    const { container } = wrap(<CostMonitoringDashboard />);
    expect(container).toBeTruthy();
  });

  it('honest-degrades to a "coming soon" empty state while the backend route is unbuilt', () => {
    fetchCostMetricsMock.mockClear();
    wrap(<CostMonitoringDashboard />);
    // Honest empty state instead of the destructive "Failed to load" alert.
    expect(screen.getByText(/Cost monitoring coming soon/i)).toBeTruthy();
    expect(screen.queryByText(/Failed to load cost metrics/i)).toBeNull();
  });

  it('never calls the dead GET /admin/cost-metrics route when the flag is off', () => {
    fetchCostMetricsMock.mockClear();
    wrap(<CostMonitoringDashboard />);
    expect(fetchCostMetricsMock).not.toHaveBeenCalled();
  });
});
