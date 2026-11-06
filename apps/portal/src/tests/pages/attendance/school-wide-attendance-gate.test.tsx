/**
 * INV-TENANCY-020 (portal gate): school-wide attendance reads are requested only
 * for school-leadership roles. Other roles get the leadership notice and no
 * request. The backend stays authoritative; these tests pin the presentation
 * gate against the real hooks and pages.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const auth = vi.hoisted(() => ({ roles: [] as string[] }));
const api = vi.hoisted(() => ({ get: vi.fn(), trends: vi.fn() }));
const tenant = vi.hoisted(() => ({ timezone: 'Africa/Nairobi' }));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1', school_id: 'school-1', full_name: 'Test User' },
    user: { id: 'u1' },
    roles: auth.roles.map((role) => ({ role })),
    hasRole: (role: string) => auth.roles.includes(role),
  }),
}));

vi.mock('@/lib/api/backend-client', () => ({
  backendApi: { get: api.get, post: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}));

vi.mock('@/lib/api/attendance', () => ({ fetchAttendanceTrends: api.trends }));

vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => ({ locale: { timezone: tenant.timezone }, isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('@/components/attendance/MarkAttendanceTab', () => ({ MarkAttendanceTab: () => null }));
vi.mock('@/components/attendance/AttendanceSessionsTab', () => ({ AttendanceSessionsTab: () => null }));
vi.mock('@/components/attendance/AttendanceReportsTab', () => ({ AttendanceReportsTab: () => null }));

vi.mock('recharts', () => ({
  ResponsiveContainer: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  LineChart: () => null,
  Line: () => null,
  XAxis: () => null,
  YAxis: () => null,
  CartesianGrid: () => null,
  Tooltip: () => null,
  Legend: () => null,
}));

import AttendanceStatsDashboard from '@/pages/attendance/AttendanceStatsDashboard';
import AttendanceReports from '@/pages/analytics/AttendanceReports';
import Attendance from '@/pages/Attendance';
import { PrincipalStatsGrid } from '@/components/principal/PrincipalStatsGrid';

function renderPage(ui: React.ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );
}

const requestedPaths = (): unknown[] => api.get.mock.calls.map((call) => call[0]);

beforeEach(() => {
  api.get.mockReset();
  api.trends.mockReset();
  api.get.mockResolvedValue({ data: { present: 10, absent: 2, late: 1, excused: 0, total: 13, attendanceRate: 92 } });
  api.trends.mockResolvedValue([]);
  tenant.timezone = 'Africa/Nairobi';
});

describe('class_teacher (outside INV-TENANCY-020)', () => {
  beforeEach(() => {
    auth.roles = ['class_teacher'];
  });

  it('stats dashboard sends no school total request and shows the leadership notice', async () => {
    renderPage(<AttendanceStatsDashboard />);
    await waitFor(() => expect(screen.getByRole('status').textContent).toContain('school leadership'));
    expect(requestedPaths()).not.toContain('/attendance/stats/school');
  });

  it('analytics reports send no school total and no trend request', async () => {
    renderPage(<AttendanceReports />);
    await waitFor(() => expect(screen.getByRole('status').textContent).toContain('school leadership'));
    expect(requestedPaths()).not.toContain('/attendance/stats/school');
    expect(api.trends).not.toHaveBeenCalled();
  });

  it('attendance page shows the notice instead of school totals', async () => {
    renderPage(<Attendance />);
    await waitFor(() => expect(screen.getByRole('status').textContent).toContain('school leadership'));
    expect(requestedPaths()).not.toContain('/attendance/stats/school');
    expect(screen.queryByText('Records Today')).toBeNull();
  });
});

describe('principal (school leadership)', () => {
  beforeEach(() => {
    auth.roles = ['principal'];
  });

  it('stats dashboard sends the school total request and shows no notice', async () => {
    renderPage(<AttendanceStatsDashboard />);
    await waitFor(() => expect(requestedPaths()).toContain('/attendance/stats/school'));
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('analytics reports send the school total and trend requests', async () => {
    renderPage(<AttendanceReports />);
    await waitFor(() => expect(requestedPaths()).toContain('/attendance/stats/school'));
    await waitFor(() => expect(api.trends).toHaveBeenCalledWith('school-1', 7));
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('attendance page shows the school totals and no notice', async () => {
    renderPage(<Attendance />);
    await waitFor(() => expect(requestedPaths()).toContain('/attendance/stats/school'));
    expect(screen.getByText('Records Today')).toBeTruthy();
    expect(screen.queryByRole('status')).toBeNull();
  });
});

describe('principal stats grid for a restricted role', () => {
  const noop = () => undefined;

  it('labels today\'s attendance as leadership-only, not as a load failure', () => {
    renderPage(
      <PrincipalStatsGrid
        totalStudents={1}
        totalStaff={1}
        feeCollectionRate={0}
        attendanceRate={null}
        attendancePresent={null}
        attendanceAbsent={null}
        attendanceRestricted
        pendingCount={0}
        onNavigate={noop}
      />,
    );
    expect(screen.getByText('Leadership only')).toBeTruthy();
    expect(screen.queryByText('Unable to load')).toBeNull();
  });

  it('keeps the load-failure label when the read failed for a permitted role', () => {
    renderPage(
      <PrincipalStatsGrid
        totalStudents={1}
        totalStaff={1}
        feeCollectionRate={0}
        attendanceRate={null}
        attendancePresent={null}
        attendanceAbsent={null}
        pendingCount={0}
        onNavigate={noop}
      />,
    );
    expect(screen.getByText('Unable to load')).toBeTruthy();
  });
});
