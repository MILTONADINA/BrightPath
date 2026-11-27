import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/backend-api', () => ({
  backendApi: {
    get: vi.fn().mockResolvedValue({ data: { present: 10, absent: 2, late: 1, excused: 0, total: 13, attendanceRate: 92 } }),
    post: vi.fn().mockResolvedValue({ data: {} }),
    patch: vi.fn().mockResolvedValue({}),
    delete: vi.fn().mockResolvedValue({}),
  },
}));

vi.mock('@/lib/api/attendance', () => ({
  fetchAttendanceTrends: vi.fn().mockResolvedValue([]),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1', school_id: 's1' },
    user: { id: 'u1' },
    tenantId: 't1', getCurrentTenantId: () => 't1',
    roles: [{ role: 'admin' }],
    hasRole: () => true,
  }),
}));

vi.mock('@/lib/authorization/checkPermissions', () => ({
  requirePermission: vi.fn().mockResolvedValue(true),
}));

vi.mock('@/lib/audit/auditLogger', () => ({
  logAuditEvent: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

import {
  useStudentAttendanceStats,
  useClassAttendanceStats,
  useSchoolAttendanceStats,
  useTeacherAttendanceStats,
  useTeacherAssessmentStats,
  useClassPerformanceOverview,
  useAttendanceTrends,
} from '@/hooks/useAttendanceStats';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useAttendanceStats', () => {
  it('useStudentAttendanceStats returns query object', () => {
    const { result } = renderHook(() => useStudentAttendanceStats('student-1'), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });

  it('useStudentAttendanceStats is disabled when no studentId', () => {
    const { result } = renderHook(() => useStudentAttendanceStats(''), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
  });

  it('useClassAttendanceStats returns query object', () => {
    const { result } = renderHook(() => useClassAttendanceStats('class-1'), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('isLoading');
  });

  it('useClassAttendanceStats accepts optional date', () => {
    const { result } = renderHook(() => useClassAttendanceStats('class-1', '2026-04-01'), { wrapper });
    expect(result.current).toBeDefined();
  });

  it('useSchoolAttendanceStats returns query object', () => {
    const { result } = renderHook(() => useSchoolAttendanceStats(), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('isLoading');
  });

  it('useTeacherAttendanceStats returns query object', () => {
    const { result } = renderHook(() => useTeacherAttendanceStats('teacher-1'), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('isLoading');
  });

  it('useTeacherAttendanceStats is disabled when no teacherId', () => {
    const { result } = renderHook(() => useTeacherAttendanceStats(''), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
  });

  it('useTeacherAssessmentStats returns query object', () => {
    const { result } = renderHook(() => useTeacherAssessmentStats('teacher-1'), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('isLoading');
  });

  it('useClassPerformanceOverview returns query object', () => {
    const { result } = renderHook(() => useClassPerformanceOverview('teacher-1'), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('isLoading');
  });

  it('useAttendanceTrends returns query object', () => {
    const { result } = renderHook(() => useAttendanceTrends('school-1'), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current).toHaveProperty('isLoading');
  });

  it('useAttendanceTrends is disabled when no schoolId', () => {
    const { result } = renderHook(() => useAttendanceTrends(undefined), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
  });
});
