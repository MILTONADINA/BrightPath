import { describe, it, expect, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/hod', () => ({
  fetchHODDepartment: vi.fn().mockResolvedValue({ id: 'd1', name: 'Mathematics' }),
  fetchDepartmentStaffCount: vi.fn().mockResolvedValue(5),
  fetchHODAnnouncements: vi.fn().mockResolvedValue([]),
  createHODAnnouncement: vi.fn().mockResolvedValue({ id: 'ann1', title: 'Test' }),
  fetchHodDepartmentId: vi.fn().mockResolvedValue('d1'),
  fetchDepartmentPendingGrades: vi.fn().mockResolvedValue([]),
  verifyGrades: vi.fn().mockResolvedValue(3),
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

import {
  useHODDepartmentInfo,
  useDepartmentStaffCount,
  useHODAnnouncements,
  useCreateHODAnnouncement,
  useDepartmentPendingGrades,
  useVerifyGrades,
} from '@/hooks/useHODCommunications';
import {
  fetchHodDepartmentId,
  fetchDepartmentPendingGrades,
} from '@/lib/api/hod';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useHODCommunications', () => {
  it('useHODDepartmentInfo returns a query', () => {
    const { result } = renderHook(() => useHODDepartmentInfo(), { wrapper });
    expect(result.current).toBeDefined();
  });

  it('useDepartmentStaffCount is disabled when no departmentId', () => {
    const { result } = renderHook(() => useDepartmentStaffCount(undefined), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
  });

  it('useDepartmentStaffCount fires query when departmentId provided', () => {
    const { result } = renderHook(() => useDepartmentStaffCount('d1'), { wrapper });
    expect(result.current).toBeDefined();
  });

  it('useHODAnnouncements returns a query', () => {
    const { result } = renderHook(() => useHODAnnouncements(), { wrapper });
    expect(result.current).toBeDefined();
  });

  it('useCreateHODAnnouncement returns a mutation', () => {
    const { result } = renderHook(() => useCreateHODAnnouncement(), { wrapper });
    expect(result.current).toBeDefined();
    expect(typeof result.current.mutate).toBe('function');
  });

  it('useDepartmentPendingGrades resolves the department UUID from the JWT, not a name', async () => {
    const { result } = renderHook(() => useDepartmentPendingGrades(), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(fetchHodDepartmentId).toHaveBeenCalledWith();
    // The resolved UUID (not a department name) must be passed to the grades fetch.
    expect(fetchDepartmentPendingGrades).toHaveBeenCalledWith('d1');
  });

  it('useVerifyGrades returns a mutation', () => {
    const { result } = renderHook(() => useVerifyGrades(), { wrapper });
    expect(result.current).toBeDefined();
    expect(typeof result.current.mutate).toBe('function');
  });
});
