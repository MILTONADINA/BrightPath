import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

const hasRole = vi.fn((_role: string) => true);
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: (role: string) => hasRole(role), isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const summary = {
  totalStudents: 412,
  overallAttendanceRate: 88.4,
  attendanceRateDelta: -2.1,
  absentToday: 31,
  lateArrivals: 9,
  lateArrivalsDelta: 4,
  chronicAbsence: 17,
  weeklyTrend: [
    { day: 'Mon', value: 90.5 },
    { day: 'Tue', value: 87.2 },
  ],
};

const useAttendanceSummary = vi.fn(() => ({ data: summary, isLoading: false, error: null }));
vi.mock('@/hooks/useAttendanceSummary', () => ({
  useAttendanceSummary: () => useAttendanceSummary(),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/shared/LoadingSpinner', () => ({
  LoadingSpinner: ({ children, ...props }: any) => <div data-testid="loadingspinner" {...props}>{children}</div>
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, ...props }: any) => <div data-testid="alert" {...props}>{children}</div>,
  AlertDescription: ({ children, ...props }: any) => <div data-testid="alertdescription" {...props}>{children}</div>
}));

vi.mock('@/components/analytics/TrendChart', () => ({
  TrendChart: (props: any) => <div data-testid="TrendChart">{JSON.stringify(props.data)}</div>
}));

vi.mock('@/components/analytics/AttendanceStatsCard', () => ({
  AttendanceStatsCard: (props: any) => <div data-testid="AttendanceStatsCard">{props.children || 'AttendanceStatsCard'}</div>
}));

vi.mock('@/components/analytics/AttendanceAlertsCard', () => ({
  AttendanceAlertsCard: (props: any) => <div data-testid="AttendanceAlertsCard">{props.children || 'AttendanceAlertsCard'}</div>
}));

import { AttendanceAnalytics } from '@/components/analytics/AttendanceAnalytics';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('AttendanceAnalytics', () => {
  it('shows the leadership notice, not figures, to a role outside INV-TENANCY-020 (e.g. hod)', () => {
    hasRole.mockImplementation((role: string) => role === 'hod');
    const { getByRole, queryByText } = wrap(<AttendanceAnalytics />);
    expect(getByRole('status').textContent).toContain('school leadership only');
    expect(queryByText('88.4%')).toBeNull();
    hasRole.mockImplementation(() => true);
  });

  it('renders real fetched attendance metrics, not fabricated constants', () => {
    const { getByText, queryByText, getByTestId } = wrap(<AttendanceAnalytics />);

    // Real values from the hook are rendered
    expect(getByText('88.4%')).toBeTruthy();
    expect(getByText('-2.1% from last week')).toBeTruthy();
    expect(getByText('31')).toBeTruthy();
    expect(getByText('Out of 412 students')).toBeTruthy();
    expect(getByText('9')).toBeTruthy();
    expect(getByText('+4 from yesterday')).toBeTruthy();
    expect(getByText('17')).toBeTruthy();

    // Old fabricated constants are gone
    expect(queryByText('92.3%')).toBeNull();
    expect(queryByText('Out of 850 students')).toBeNull();
    expect(queryByText('+1.2% from last week')).toBeNull();

    // Weekly trend is bound to fetched data (mapped day -> month)
    const trend = getByTestId('TrendChart').textContent || '';
    expect(trend).toContain('"month":"Mon"');
    expect(trend).toContain('"value":90.5');
    expect(trend).not.toContain('94'); // old hardcoded Wed value
  });

  it('shows the loading spinner while fetching', () => {
    useAttendanceSummary.mockReturnValueOnce({ data: undefined, isLoading: true, error: null } as any);
    const { getByTestId } = wrap(<AttendanceAnalytics />);
    expect(getByTestId('loadingspinner')).toBeTruthy();
  });
});
