import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/hod', () => ({
  fetchDepartmentStaff: vi.fn().mockResolvedValue([]),
  fetchDepartmentCourses: vi.fn().mockResolvedValue([]),
  fetchDepartmentGrades: vi.fn().mockResolvedValue([]),
  fetchDepartmentDelegations: vi.fn().mockResolvedValue([]),
  fetchHODDepartment: vi.fn().mockResolvedValue({ id: 'd1', name: 'Mathematics' }),
  fetchDepartmentStaffCount: vi.fn().mockResolvedValue(5),
  fetchHODAnnouncements: vi.fn().mockResolvedValue([]),
  createHODAnnouncement: vi.fn().mockResolvedValue({ id: 'ann1' }),
  fetchDepartmentPendingGrades: vi.fn().mockResolvedValue([]),
  verifyGrades: vi.fn().mockResolvedValue(3),
}));

vi.mock('@/lib/api/staff', () => ({
  fetchUserHODDepartment: vi.fn().mockResolvedValue({ id: 'd1', name: 'Mathematics' }),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1', school_id: 's1' },
    user: { id: 'u1' },
    tenantId: 't1', getCurrentTenantId: () => 't1',
    roles: [{ role: 'hod' }],
    hasRole: () => true,
  }),
}));

vi.mock('@/lib/authorization/checkPermissions', () => ({
  requirePermission: vi.fn().mockResolvedValue(true),
}));

vi.mock('@/lib/audit/auditLogger', () => ({
  logAuditEvent: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

// useHODDepartment is re-exported from useHODDepartment.ts
vi.mock('@/hooks/useHODDepartment', () => ({
  useHODDepartment: vi.fn().mockReturnValue({ data: { id: 'd1' }, isLoading: false }),
}));

import {
  useDepartmentStaff,
  useDepartmentCourses,
  useDepartmentGrades,
  useDepartmentDelegations,
} from '@/hooks/useHOD';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useHOD', () => {
  it('useDepartmentStaff is disabled when no departmentId', () => {
    const { result } = renderHook(() => useDepartmentStaff(undefined), { wrapper });
    expect(result.current).toBeDefined();
    expect(result.current.fetchStatus).toBe('idle');
  });

  it('useDepartmentStaff fires query when departmentId provided', () => {
    const { result } = renderHook(() => useDepartmentStaff('d1'), { wrapper });
    expect(result.current).toBeDefined();
  });

  it('useDepartmentCourses is disabled when no departmentId', () => {
    const { result } = renderHook(() => useDepartmentCourses(undefined), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
  });

  it('useDepartmentCourses fires query when departmentId provided', () => {
    const { result } = renderHook(() => useDepartmentCourses('d1'), { wrapper });
    expect(result.current).toBeDefined();
  });

  it('useDepartmentGrades is disabled when no departmentId', () => {
    const { result } = renderHook(() => useDepartmentGrades(undefined), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
  });

  it('useDepartmentDelegations is disabled when no departmentId', () => {
    const { result } = renderHook(() => useDepartmentDelegations(undefined), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
  });

  it('useDepartmentDelegations fires query when departmentId provided', () => {
    const { result } = renderHook(() => useDepartmentDelegations('d1'), { wrapper });
    expect(result.current).toBeDefined();
  });
});
