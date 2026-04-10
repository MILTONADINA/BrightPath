import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/backend-api', () => ({
  backendApi: {
    get: vi.fn().mockResolvedValue({ data: [] }),
    post: vi.fn().mockResolvedValue({ data: {} }),
    patch: vi.fn().mockResolvedValue({ data: {} }),
    delete: vi.fn().mockResolvedValue({ data: undefined }),
  },
}));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, user: { id: 'u1' } }) }));
vi.mock('@/lib/authorization/checkPermissions', () => ({ requirePermission: vi.fn().mockResolvedValue(true) }));
vi.mock('@/lib/audit/auditLogger', () => ({ logAuditEvent: vi.fn().mockResolvedValue(undefined) }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn() } }));

import {
  useAttendanceRecords,
  useStudentAttendanceStats,
  useClassAttendanceStats,
  useSchoolAttendanceStats,
  useCreateAttendance,
  useBulkUpsertAttendance,
  useUpdateAttendance,
  useDeleteAttendance,
} from '@/hooks/queries/useAttendance';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useAttendance hooks', () => {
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
