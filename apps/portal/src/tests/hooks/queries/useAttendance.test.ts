import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/backend-api', () => ({
  backendApi: {
    get: vi.fn().mockResolvedValue({
      data: { data: [], meta: { hasMore: false, page: 1, limit: 100, total: 0 } },
    }),
    post: vi.fn().mockResolvedValue({ data: {} }),
    patch: vi.fn().mockResolvedValue({ data: {} }),
    delete: vi.fn().mockResolvedValue({ data: undefined }),
  },
}));
const authState = vi.hoisted(() => ({ hasRole: (_role: string): boolean => true }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1' },
    user: { id: 'u1' },
    hasRole: (role: string) => authState.hasRole(role),
  }),
}));
vi.mock('@/lib/authorization/checkPermissions', () => ({ requirePermission: vi.fn().mockResolvedValue(true) }));
vi.mock('@/lib/audit/auditLogger', () => ({ logAuditEvent: vi.fn().mockResolvedValue(undefined) }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn() } }));

import {
  fetchAttendanceRecordRows,
  useAttendanceRecords,
  useStudentAttendanceStats,
  useClassAttendanceStats,
  useSchoolAttendanceStats,
  useCreateAttendance,
  useBulkUpsertAttendance,
  useUpdateAttendance,
  useDeleteAttendance,
} from '@/hooks/queries/useAttendance';
import { backendApi } from '@/lib/backend-api';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useAttendance hooks', () => {
  it('materializes every authoritative attendance page', async () => {
    vi.mocked(backendApi.get)
      .mockResolvedValueOnce({
        data: { data: [{ id: 'r1' }], meta: { hasMore: true, page: 1, limit: 100, total: 2 } },
      } as never)
      .mockResolvedValueOnce({
        data: { data: [{ id: 'r2' }], meta: { hasMore: false, page: 2, limit: 100, total: 2 } },
      } as never);
    await expect(fetchAttendanceRecordRows({ classId: 'class-1' })).resolves.toEqual([
      { id: 'r1' },
      { id: 'r2' },
    ]);
    expect(backendApi.get).toHaveBeenNthCalledWith(1, '/attendance/records', {
      params: { class_id: 'class-1', page: 1, limit: 100 },
    });
    expect(backendApi.get).toHaveBeenNthCalledWith(2, '/attendance/records', {
      params: { class_id: 'class-1', page: 2, limit: 100 },
    });
  });
  it('useAttendanceRecords returns result', () => {
    const { result } = renderHook(() => useAttendanceRecords(), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useStudentAttendanceStats returns result', () => {
    const { result } = renderHook(() => useStudentAttendanceStats('s1'), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useClassAttendanceStats returns result', () => {
    const { result } = renderHook(() => useClassAttendanceStats('c1'), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useSchoolAttendanceStats returns result', () => {
    const { result } = renderHook(() => useSchoolAttendanceStats(), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useSchoolAttendanceStats never issues the school read for a non-leadership caller (INV-TENANCY-020)', async () => {
    authState.hasRole = () => false;
    vi.mocked(backendApi.get).mockClear();
    try {
      const { result } = renderHook(() => useSchoolAttendanceStats(), { wrapper });
      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(result.current.fetchStatus).toBe('idle');
      expect(
        vi.mocked(backendApi.get).mock.calls.some(([url]) => String(url).includes('/attendance/stats/school')),
      ).toBe(false);
    } finally {
      authState.hasRole = () => true;
    }
  });
  it('useCreateAttendance returns mutation', () => {
    const { result } = renderHook(() => useCreateAttendance(), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useBulkUpsertAttendance returns mutation', () => {
    const { result } = renderHook(() => useBulkUpsertAttendance(), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useUpdateAttendance returns mutation', () => {
    const { result } = renderHook(() => useUpdateAttendance(), { wrapper });
    expect(result.current).toBeDefined();
  });
  it('useDeleteAttendance returns mutation', () => {
    const { result } = renderHook(() => useDeleteAttendance(), { wrapper });
    expect(result.current).toBeDefined();
  });
});
