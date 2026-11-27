import { beforeEach, describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

const schoolStatsMock = vi.hoisted(() => vi.fn());
vi.mock('@/hooks/useSchoolStats', () => ({ useSchoolStats: () => schoolStatsMock() }));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: (props: any) => <div data-testid="school-stats-error">{props.title}</div>
}));

vi.mock('@/components/shared/LoadingSpinner', () => ({
  LoadingSpinner: () => <div data-testid="school-stats-loading">Loading school statistics</div>
}));

import JSSPrincipalDashboard from '@/pages/jss/JSSPrincipalDashboard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('JSSPrincipalDashboard', () => {
  beforeEach(() => {
    schoolStatsMock.mockReset();
    schoolStatsMock.mockReturnValue({
      data: {
        totalStudents: 731, activeStudents: 709, totalStaff: 29, totalClasses: 17,
        attendanceRate: 93, passRate: 81, pendingInvites: 3,
      },
      isLoading: false, error: null, refetch: vi.fn(),
    });
  });

  it('renders without crashing', () => {
    const { container } = wrap(<JSSPrincipalDashboard />);
    expect(container).toBeTruthy();
  });

  it('shows an error and no fabricated headline zeroes when school stats fail', () => {
    schoolStatsMock.mockReturnValue({
      data: undefined, isLoading: false, error: new Error('stats unavailable'), refetch: vi.fn(),
    });

    const { getByTestId, queryByText } = wrap(<JSSPrincipalDashboard />);

    expect(getByTestId('school-stats-error')).toBeTruthy();
    expect(queryByText('0%')).toBeNull();
    expect(queryByText('0')).toBeNull();
    expect(queryByText('Classes')).toBeNull();
  });

  it('does not render headline metrics while school stats are loading', () => {
    schoolStatsMock.mockReturnValue({
      data: undefined, isLoading: true, error: null, refetch: vi.fn(),
    });

    const { getByTestId, queryByText } = wrap(<JSSPrincipalDashboard />);

    expect(getByTestId('school-stats-loading')).toBeTruthy();
    expect(queryByText('0%')).toBeNull();
    expect(queryByText('Total Students')).toBeNull();
  });

  it('renders the exact successful class and attendance values from the shared adapter', () => {
    const { getByText } = wrap(<JSSPrincipalDashboard />);

    expect(getByText('731')).toBeTruthy();
    expect(getByText('29')).toBeTruthy();
    expect(getByText('17')).toBeTruthy();
    expect(getByText('93%')).toBeTruthy();
  });

  it('preserves a successful all-zero stats response as genuine zeroes', () => {
    schoolStatsMock.mockReturnValue({
      data: {
        totalStudents: 0, activeStudents: 0, totalStaff: 0, totalClasses: 0,
        attendanceRate: 0, passRate: 0, pendingInvites: 0,
      },
      isLoading: false, error: null, refetch: vi.fn(),
    });

    const { getAllByText, getByText, queryByTestId } = wrap(<JSSPrincipalDashboard />);

    expect(getAllByText('0')).toHaveLength(3);
    expect(getByText('0%')).toBeTruthy();
    expect(queryByTestId('school-stats-error')).toBeNull();
  });
});
