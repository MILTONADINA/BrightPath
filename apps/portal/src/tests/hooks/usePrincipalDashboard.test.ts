import { beforeEach, describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

let staffStats = { totalStaff: 37, teachers: 21, admin: 9, support: 7 };

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1', school_id: 's1' },
    user: { id: 'u1' },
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
  useSchoolAttendanceStats: () => ({
    data: { attendanceRate: 92 },
    isLoading: false,
    error: null,
  }),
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
  principalPortalService: {
    getPendingApprovals: vi.fn().mockResolvedValue({ assessments: 1, expenses: 2, leaveRequests: 3 }),
    getRecentCommunications: vi.fn().mockResolvedValue([]),
    getUpcomingEvents: vi.fn().mockResolvedValue([]),
    getSystemAlerts: vi.fn().mockResolvedValue([]),
    getOverdueFees: vi.fn().mockResolvedValue({ count: 5, total: 2500 }),
  },
}));

import { usePrincipalDashboard } from '@/hooks/usePrincipalDashboard';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('usePrincipalDashboard', () => {
  beforeEach(() => {
    staffStats = { totalStaff: 37, teachers: 21, admin: 9, support: 7 };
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
});
