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

vi.mock('@/lib/api/analytics', () => ({
  fetchEnrollmentChartData: vi.fn()
}));

import EnrollmentChart from '@/components/analytics/EnrollmentChart';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('EnrollmentChart', () => {
  it('fetches the enrollment chart data and shows the empty message when no points are returned', async () => {
    const { fetchEnrollmentChartData } = await import('@/lib/api/analytics');
    vi.mocked(fetchEnrollmentChartData).mockResolvedValueOnce([]);
    const { findByText, queryByText } = wrap(<EnrollmentChart />);
    expect(await findByText('No enrollment data available')).toBeInTheDocument();
    expect(fetchEnrollmentChartData).toHaveBeenCalledTimes(1);
    expect(queryByText('Enrollment data unavailable')).toBeNull();
  });

  it('shows an explicit retryable error when the read fails', async () => {
    const { fetchEnrollmentChartData } = await import('@/lib/api/analytics');
    vi.mocked(fetchEnrollmentChartData).mockRejectedValueOnce(new Error('enrollment read failed'));
    const { findByText, queryByText } = wrap(<EnrollmentChart />);
    expect(await findByText('Enrollment data unavailable')).toBeTruthy();
    expect(queryByText('No enrollment data available')).toBeNull();
  });
});
