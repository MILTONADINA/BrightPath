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

vi.mock('@/hooks/useDashboardStats', () => ({
  useDashboardStats: () => ({ data: { totalStudents: 10, activeCourses: 4, collectionRate: 87, attendancePercentage: 91 }, isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() })
}));

const quickStatsProps = vi.hoisted(() => ({ current: null as any }));
vi.mock('@/components/shared/QuickStats', () => ({
  QuickStats: (props: any) => {
    quickStatsProps.current = props;
    return <div data-testid="quickstats" />;
  }
}));

import { StatsOverview } from '@/components/dashboard/StatsOverview';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('StatsOverview', () => {
  it('renders StatsOverview without crashing', () => {
    const { container } = wrap(<StatsOverview />);
    expect(container).toBeTruthy();
    expect(quickStatsProps.current.stats).toEqual(expect.arrayContaining([
      expect.objectContaining({ label: 'Collection Rate', value: '87%' }),
    ]));
    expect(JSON.stringify(quickStatsProps.current.stats)).not.toContain('KES');
  });
});
