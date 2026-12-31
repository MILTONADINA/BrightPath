import { beforeEach, describe, it, expect, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

let staffStats = { totalStaff: 37, teachers: 21, admin: 9, support: 7 };
let attendanceQuery: { data: unknown; isLoading: boolean; error: unknown } = {
  data: { attendanceRate: 92, present: 110, absent: 10 },
  isLoading: false,
  error: null,
};
const principalService = vi.hoisted(() => ({
  getPendingApprovals: vi.fn(),
  getRecentCommunications: vi.fn(),
  getUpcomingEvents: vi.fn(),
  getSystemAlerts: vi.fn(),
  getOverdueFees: vi.fn(),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1', school_id: 's1' },
    user: { id: 'u1' },
    hasRole: () => true,
  }),
}));

vi.mock('@/hooks/useSchoolStats', () => ({
  useSchoolStats: () => ({
    data: { totalStudents: 120 },
    isLoading: false,
    error: null,
  }),
}));

vi.mock('@/hooks/useStaff', () => ({
  useStaffStats: () => ({
    data: staffStats,
    isLoading: false,
    error: null,
  }),
}));

vi.mock('@/hooks/useAttendanceStats', () => ({
  useSchoolAttendanceStats: () => attendanceQuery,
}));

vi.mock('@/hooks/useFees', () => ({
  useFeeStats: () => ({
    data: { totalInvoiced: 10000, totalCollected: 8000 },
    isLoading: false,
    error: null,
  }),
}));

vi.mock('@/hooks/useGrades', () => ({
  useAssessments: () => ({
    data: [],
    isLoading: false,
    error: null,
  }),
}));

vi.mock('@/lib/api/principal-portal', () => ({
  principalPortalService: principalService,
}));

import { usePrincipalDashboard } from '@/hooks/usePrincipalDashboard';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('usePrincipalDashboard', () => {
  beforeEach(() => {
    staffStats = { totalStaff: 37, teachers: 21, admin: 9, support: 7 };
    attendanceQuery = {
      data: { attendanceRate: 92, present: 110, absent: 10 },
      isLoading: false,
      error: null,
    };
    principalService.getPendingApprovals
      .mockReset()
      .mockResolvedValue({ assessments: 1, expenses: 2, leaveRequests: 3 });
    principalService.getRecentCommunications.mockReset().mockResolvedValue([]);
    principalService.getUpcomingEvents.mockReset().mockResolvedValue([]);
    principalService.getSystemAlerts.mockReset().mockResolvedValue([]);
    principalService.getOverdueFees
      .mockReset()
      .mockResolvedValue({ count: 5, total: '2500.00', currency: 'KES' });
  });

  it('returns all expected fields', () => {
    const { result } = renderHook(() => usePrincipalDashboard(), { wrapper });
    expect(result.current).toHaveProperty('isLoading');
    expect(result.current).toHaveProperty('criticalError');
    expect(result.current).toHaveProperty('totalStudents');
    expect(result.current).toHaveProperty('totalStaff');
    expect(result.current).toHaveProperty('attendanceRate');
    expect(result.current).toHaveProperty('feeCollectionRate');
    expect(result.current).toHaveProperty('pendingCount');
    expect(result.current).toHaveProperty('assessments');
    expect(result.current).toHaveProperty('recentCommunications');
    expect(result.current).toHaveProperty('upcomingEvents');
    expect(result.current).toHaveProperty('systemAlerts');
    expect(result.current).toHaveProperty('overdueFees');
  });

  it('computes totalStudents from school stats', () => {
    const { result } = renderHook(() => usePrincipalDashboard(), { wrapper });
    expect(result.current.totalStudents).toBe(120);
  });

  it('uses the authoritative total staff count instead of treating StaffStats as an array', () => {
    const { result } = renderHook(() => usePrincipalDashboard(), { wrapper });
    expect(result.current.totalStaff).toBe(37);
    expect(result.current.totalStaff).not.toBe(staffStats.teachers);
  });

  it('preserves an authoritative zero total without fabricating staff', () => {
    staffStats = { totalStaff: 0, teachers: 0, admin: 0, support: 0 };

    const { result } = renderHook(() => usePrincipalDashboard(), { wrapper });

    expect(result.current.totalStaff).toBe(0);
  });

  it('computes attendanceRate from attendance stats', () => {
    const { result } = renderHook(() => usePrincipalDashboard(), { wrapper });
    expect(result.current.attendanceRate).toBe(92);
  });

  it('marks attendance unavailable instead of reporting a measured 0% during an outage', () => {
    const outage = new Error('attendance stats unavailable');
    attendanceQuery = { data: undefined, isLoading: false, error: outage };

    const { result } = renderHook(() => usePrincipalDashboard(), { wrapper });

    expect(result.current.attendanceError).toBe(outage);
    expect(result.current.attendanceRate).toBeNull();
    expect(result.current.attendanceRate).not.toBe(0);
    expect(result.current.attendancePresent).toBeNull();
    expect(result.current.attendanceAbsent).toBeNull();
  });

  it('preserves an authoritative zero attendance rate when the read succeeded', () => {
    attendanceQuery = {
      data: { attendanceRate: 0, present: 0, absent: 120 },
      isLoading: false,
      error: null,
    };

    const { result } = renderHook(() => usePrincipalDashboard(), { wrapper });

    expect(result.current.attendanceRate).toBe(0);
    expect(result.current.attendancePresent).toBe(0);
    expect(result.current.attendanceAbsent).toBe(120);
  });

  it('computes feeCollectionRate as percentage', () => {
    const { result } = renderHook(() => usePrincipalDashboard(), { wrapper });
    // (8000 / 10000) * 100 = 80
    expect(result.current.feeCollectionRate).toBe(80);
  });

  it('isLoading is false when all sub-hooks are not loading', () => {
    const { result } = renderHook(() => usePrincipalDashboard(), { wrapper });
    expect(result.current.isLoading).toBe(false);
  });

  it('criticalError is null when no errors present', () => {
    const { result } = renderHook(() => usePrincipalDashboard(), { wrapper });
    expect(result.current.criticalError).toBeFalsy();
  });

  it('marks approval counts unavailable instead of reporting zero during an outage', async () => {
    const outage = new Error('approval counts unavailable');
    principalService.getPendingApprovals.mockRejectedValue(outage);

    const { result } = renderHook(() => usePrincipalDashboard(), { wrapper });

    await waitFor(() => expect(result.current.approvalsError).toBe(outage));
    expect(result.current.pendingCount).toBeNull();
  });

  it.each([
    ['every counted figure is zero', { assessments: 0, expenses: null, leaveRequests: null }],
    ['a counted figure is not zero', { assessments: 4, expenses: 2, leaveRequests: null }],
  ])('reports no total when a section was not counted and %s', async (_label, counts) => {
    principalService.getPendingApprovals.mockResolvedValue(counts);
    const client = new QueryClient();
    const settled = ({ children }: { children: React.ReactNode }) =>
      React.createElement(QueryClientProvider, { client }, children);

    const { result } = renderHook(() => usePrincipalDashboard(), { wrapper: settled });

    // null is also the pending value, so assert only after the answer is rendered.
    await waitFor(() =>
      expect(client.getQueriesData({ queryKey: ['pending-approvals'] })[0]?.[1]).toEqual(counts),
    );
    await act(() => new Promise<void>((resolve) => setTimeout(resolve, 0)));
    expect(result.current.pendingCount).toBeNull();
  });

  it('totals the three sections when every one was counted', async () => {
    const { result } = renderHook(() => usePrincipalDashboard(), { wrapper });

    await waitFor(() => expect(result.current.pendingCount).toBe(6));
  });

  it('exposes alert and overdue-fee failures while preserving successful empty communications and events', async () => {
    const alertOutage = new Error('alerts unavailable');
    const feeOutage = new Error('overdue fees unavailable');
    principalService.getSystemAlerts.mockRejectedValue(alertOutage);
    principalService.getOverdueFees.mockRejectedValue(feeOutage);

    const { result } = renderHook(() => usePrincipalDashboard(), { wrapper });

    await waitFor(() => expect(result.current.alertsError).toBe(alertOutage));
    await waitFor(() => expect(result.current.overdueFeesError).toBe(feeOutage));
    expect(result.current.systemAlerts).toBeUndefined();
    expect(result.current.overdueFees).toBeUndefined();
    expect(result.current.recentCommunications).toEqual([]);
    expect(result.current.upcomingEvents).toEqual([]);
  });
});
