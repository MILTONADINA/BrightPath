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

const fetchStudentPerformanceChartData = vi.hoisted(() => vi.fn());
vi.mock('@/lib/api/analytics', () => ({
  fetchStudentPerformanceChartData: (...args: unknown[]) => fetchStudentPerformanceChartData(...args),
}));

import StudentPerformanceChart from '@/components/analytics/StudentPerformanceChart';

const makeQc = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={makeQc()}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('StudentPerformanceChart', () => {
  it('fetches the unfiltered chart data and states when there is none', async () => {
    fetchStudentPerformanceChartData.mockReset().mockResolvedValue([]);
    wrap(<StudentPerformanceChart />);
    expect(await screen.findByText('No performance data available')).toBeInTheDocument();
    expect(fetchStudentPerformanceChartData).toHaveBeenCalledTimes(1);
    expect(fetchStudentPerformanceChartData).toHaveBeenCalledWith();
    expect(screen.queryByText('Student performance unavailable')).not.toBeInTheDocument();
  });

  it('shows a failure instead of an empty performance chart', async () => {
    fetchStudentPerformanceChartData.mockRejectedValue(new Error('performance failed'));
    wrap(<StudentPerformanceChart />);
    await waitFor(() => expect(screen.getByText('Student performance unavailable')).toBeInTheDocument());
  });
});
