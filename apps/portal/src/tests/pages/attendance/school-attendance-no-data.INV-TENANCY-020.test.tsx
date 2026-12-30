import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

/**
 * INV-TENANCY-020 — no data is not 0% attendance. A school total whose window
 * holds no marked entries arrives with attendanceRate null; the school
 * attendance stats dashboard must render "No data" for it, never a 0.0% rate
 * and never crash on the null.
 */
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => vi.fn(),
    useParams: () => ({}),
    useSearchParams: () => [new URLSearchParams(), vi.fn()],
    useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }),
  };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' },
    roles: [{ role: 'principal' }],
    hasRole: () => true,
    isLoading: false,
    user: { id: 'u1' },
    tenantId: 't1',
    getCurrentTenantId: () => 't1',
  }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('@/hooks/useAttendanceStats', () => ({
  useSchoolAttendanceStats: () => ({
    data: { present: 0, absent: 0, late: 0, excused: 0, total: 0, attendanceRate: null },
    isLoading: false,
    error: null,
    refetch: vi.fn(),
  }),
}));

import AttendanceStatsDashboard from '@/pages/attendance/AttendanceStatsDashboard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });

describe('INV-TENANCY-020 school attendance dashboard with no marked entries', () => {
  it('renders "No data" for a null school attendance rate, not 0.0%', () => {
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <AttendanceStatsDashboard />
        </MemoryRouter>
      </QueryClientProvider>
    );

    expect(screen.getByText('No data')).toBeTruthy();
    expect(screen.queryByText('0.0%')).toBeNull();
  });
});
