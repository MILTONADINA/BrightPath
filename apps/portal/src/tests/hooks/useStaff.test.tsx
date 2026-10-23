import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

// Mock all dependencies
vi.mock('@/lib/api/staff', () => ({
  fetchStaff: vi.fn().mockResolvedValue([{ id: 'staff1' }]),
  fetchStaffPage: vi.fn().mockResolvedValue({
    data: [{ id: 'staff1' }],
    meta: { total: 51, page: 1, limit: 25 },
  }),
  fetchStaffById: vi.fn().mockResolvedValue({ id: 'staff1', first_name: 'John' }),
  createStaff: vi.fn().mockResolvedValue({ id: 'staff-new' }),
  updateStaff: vi.fn().mockResolvedValue({ id: 'staff1' }),
  deleteStaff: vi.fn().mockResolvedValue(undefined),
  assignSubjectToStaff: vi.fn().mockResolvedValue({ id: 'assign1' }),
  removeSubjectAssignment: vi.fn().mockResolvedValue(undefined),
  fetchStaffAssignments: vi.fn().mockResolvedValue([{ id: 'a1' }]),
  createLeaveRequest: vi.fn().mockResolvedValue({ id: 'lr1' }),
  approveLeaveRequest: vi.fn().mockResolvedValue({ id: 'lr1' }),
  rejectLeaveRequest: vi.fn().mockResolvedValue({ id: 'lr1' }),
  fetchLeaveRequests: vi.fn().mockResolvedValue([{ id: 'lr1' }]),
  getStaffLeaveBalance: vi.fn().mockResolvedValue({ annual: 10, sick: 5 }),
  getStaffStatistics: vi.fn().mockResolvedValue({ total: 50, active: 45 }),
  fetchDepartments: vi.fn().mockResolvedValue([{ id: 'd1', name: 'Science' }]),
  _type: undefined,
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'user1', tenant_id: 'tenant1', school_id: 'school1', email: 'test@test.com' },
    user: { id: 'user1' },
    roles: [],
    hasRole: vi.fn(),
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

vi.mock('@/lib/backend-api', () => ({
  backendApi: {
    post: vi.fn().mockResolvedValue({ data: { id: 'dept1' } }),
    put: vi.fn().mockResolvedValue({ data: { id: 'dept1' } }),
    // useUpdateDepartment now issues a PATCH /departments/:id (was PUT).
    patch: vi.fn().mockResolvedValue({ data: { id: 'dept1' } }),
  },
}));

import {
  useStaff,
  useStaffPage,
  useStaffMember,
  useStaffStats,
  useCreateStaff,
  useUpdateStaff,
  useDeleteStaff,
  useAssignSubject,
  useRemoveSubjectAssignment,
  useStaffAssignments,
  useCreateLeaveRequest,
  useApproveLeaveRequest,
  useRejectLeaveRequest,
  useLeaveRequests,
  useStaffLeaveBalance,
  useDepartments,
  useCreateDepartment,
  useUpdateDepartment,
  staffKeys,
} from '@/hooks/queries/useStaff';

import {
  fetchStaff,
  fetchStaffPage,
  fetchStaffById,
  createStaff,
  updateStaff,
  deleteStaff,
  assignSubjectToStaff,
  removeSubjectAssignment,
  fetchStaffAssignments,
  createLeaveRequest,
  approveLeaveRequest,
  rejectLeaveRequest,
  fetchLeaveRequests,
  getStaffLeaveBalance,
  getStaffStatistics,
  fetchDepartments,
} from '@/lib/api/staff';

import { requirePermission } from '@/lib/authorization/checkPermissions';
import { logAuditEvent } from '@/lib/audit/auditLogger';
import { backendApi } from '@/lib/backend-api';

const createWrapper = () => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: 0 },
      mutations: { retry: false },
    },
  });
  return ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
};

describe('useStaff Hooks', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // =========================================================================
  // QUERY KEY STRUCTURE
  // =========================================================================

  describe('staffKeys', () => {
    it('should generate correct key structures', () => {
      expect(staffKeys.all).toEqual(['staff']);
      expect(staffKeys.lists()).toEqual(['staff', 'list']);
      expect(staffKeys.list({ status: 'active' })).toEqual(['staff', 'list', { status: 'active' }]);
      expect(staffKeys.details()).toEqual(['staff', 'detail']);
      expect(staffKeys.detail('s1')).toEqual(['staff', 'detail', 's1']);
      expect(staffKeys.assignments('s1', 'y1')).toEqual(['staff', 'assignments', 's1', 'y1']);
      expect(staffKeys.leaveRequests({ status: 'pending' })).toEqual(['staff', 'leave', { status: 'pending' }]);
      expect(staffKeys.leaveBalance('s1', 2024)).toEqual(['staff', 'balance', 's1', 2024]);
      expect(staffKeys.stats('org1')).toEqual(['staff', 'stats', 'org1']);
    });
  });

  // =========================================================================
  // QUERY HOOKS
  // =========================================================================

  describe('useStaff', () => {
    it('should fetch staff list', async () => {
      const wrapper = createWrapper();
      const { result } = renderHook(() => useStaff(), { wrapper });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(fetchStaff).toHaveBeenCalledWith({});
    });

    it('should pass params to fetchStaff', async () => {
      const wrapper = createWrapper();
      const params = { status: 'active' as const };
      const { result } = renderHook(() => useStaff(params), { wrapper });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(fetchStaff).toHaveBeenCalledWith(params);
    });

    it('returns the array normalized by the API boundary', async () => {
      const wrapper = createWrapper();
      const { result } = renderHook(() => useStaff(), { wrapper });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(result.current.data).toEqual([{ id: 'staff1' }]);
    });

    it('preserves pagination metadata for directory consumers', async () => {
      const wrapper = createWrapper();
      const params = { page: 1, limit: 25, search: 'EMP026' };
      const { result } = renderHook(() => useStaffPage(params), { wrapper });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(fetchStaffPage).toHaveBeenCalledWith(params);
      expect(result.current.data?.meta.total).toBe(51);
    });
  });

  describe('useStaffMember', () => {
    it('should fetch staff member by id', async () => {
      const wrapper = createWrapper();
      const { result } = renderHook(() => useStaffMember('s1'), { wrapper });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(fetchStaffById).toHaveBeenCalledWith('s1');
      expect(result.current.data).toEqual({ id: 'staff1', first_name: 'John' });
    });

    it('should not fetch when id is undefined', () => {
      const wrapper = createWrapper();
      const { result } = renderHook(() => useStaffMember(undefined), { wrapper });
      expect(result.current.fetchStatus).toBe('idle');
    });

    it('should not fetch when enabled is false', () => {
      const wrapper = createWrapper();
      const { result } = renderHook(() => useStaffMember('s1', false), { wrapper });
      expect(result.current.fetchStatus).toBe('idle');
    });
  });

  describe('useStaffStats', () => {
    it('should fetch staff statistics', async () => {
      const wrapper = createWrapper();
      const { result } = renderHook(() => useStaffStats('org1'), { wrapper });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(getStaffStatistics).toHaveBeenCalledWith('org1');
      expect(result.current.data).toEqual({ total: 50, active: 45 });
    });
  });

  describe('useStaffAssignments', () => {
    it('should fetch staff assignments', async () => {
      const wrapper = createWrapper();
      const { result } = renderHook(() => useStaffAssignments('s1', 'y1'), { wrapper });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(fetchStaffAssignments).toHaveBeenCalledWith('s1', 'y1');
    });

    it('should not fetch when staffId is empty', () => {
      const wrapper = createWrapper();
      const { result } = renderHook(() => useStaffAssignments(''), { wrapper });
      expect(result.current.fetchStatus).toBe('idle');
    });
  });

  describe('useLeaveRequests', () => {
    it('should fetch leave requests', async () => {
      const wrapper = createWrapper();
      const params = { status: 'pending' };
      const { result } = renderHook(() => useLeaveRequests(params), { wrapper });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(fetchLeaveRequests).toHaveBeenCalledWith(params);
    });
  });

  describe('useStaffLeaveBalance', () => {
    it('should fetch leave balance', async () => {
      const wrapper = createWrapper();
      const { result } = renderHook(() => useStaffLeaveBalance('s1', 2024), { wrapper });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(getStaffLeaveBalance).toHaveBeenCalledWith('s1', 2024);
    });

    it('should not fetch when staffId is empty', () => {
      const wrapper = createWrapper();
      const { result } = renderHook(() => useStaffLeaveBalance('', 2024), { wrapper });
      expect(result.current.fetchStatus).toBe('idle');
    });

    it('should not fetch when year is 0', () => {
      const wrapper = createWrapper();
      const { result } = renderHook(() => useStaffLeaveBalance('s1', 0), { wrapper });
      expect(result.current.fetchStatus).toBe('idle');
    });
  });

  describe('useDepartments', () => {
    it('should fetch departments using auth context', async () => {
      const wrapper = createWrapper();
      const { result } = renderHook(() => useDepartments(), { wrapper });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(fetchDepartments).toHaveBeenCalledWith('tenant1', 'school1');
    });

    it('should use provided tenantId/schoolId over auth context', async () => {
      const wrapper = createWrapper();
      const { result } = renderHook(() => useDepartments('t2', 's2'), { wrapper });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(fetchDepartments).toHaveBeenCalledWith('t2', 's2');
    });
  });

  // =========================================================================
  // MUTATION HOOKS
  // =========================================================================

  describe('useCreateStaff', () => {
    it('should create staff with permission check and audit', async () => {
      const wrapper = createWrapper();
      const { result } = renderHook(() => useCreateStaff(), { wrapper });

      const input = { designation: 'Teacher', first_name: 'Test' } as Parameters<typeof createStaff>[0];
      await act(async () => {
        await result.current.mutateAsync(input);
      });

      expect(requirePermission).toHaveBeenCalledWith('user1', 'create', 'staff');
      expect(createStaff).toHaveBeenCalledWith(input);
      expect(logAuditEvent).toHaveBeenCalledWith(expect.objectContaining({
        action: 'staff.created',
        entityType: 'staff',
      }));
    });
  });

  describe('useUpdateStaff', () => {
    it('should update staff with permission check and audit', async () => {
      const wrapper = createWrapper();
      const { result } = renderHook(() => useUpdateStaff(), { wrapper });

      await act(async () => {
        await result.current.mutateAsync({ id: 's1', data: { first_name: 'Updated' } });
      });

      expect(requirePermission).toHaveBeenCalledWith('user1', 'update', 'staff', 's1');
      expect(updateStaff).toHaveBeenCalledWith('s1', { first_name: 'Updated' });
      expect(logAuditEvent).toHaveBeenCalledWith(expect.objectContaining({
        action: 'staff.updated',
        entityId: 's1',
      }));
    });
  });

  describe('useDeleteStaff', () => {
    it('should delete staff with permission check and audit', async () => {
      const wrapper = createWrapper();
      const { result } = renderHook(() => useDeleteStaff(), { wrapper });

      await act(async () => {
        await result.current.mutateAsync('s1');
      });

      expect(requirePermission).toHaveBeenCalledWith('user1', 'delete', 'staff', 's1');
      expect(deleteStaff).toHaveBeenCalledWith('s1');
      expect(logAuditEvent).toHaveBeenCalledWith(expect.objectContaining({
        action: 'staff.deleted',
        entityId: 's1',
      }));
    });
  });

  describe('useAssignSubject', () => {
    it('should assign subject with permission check and audit', async () => {
      const wrapper = createWrapper();
      const { result } = renderHook(() => useAssignSubject(), { wrapper });

      const input = { staffId: 's1', subjectId: 'sub1', classId: 'c1', academicYearId: 'y1' };
      await act(async () => {
        await result.current.mutateAsync(input);
      });

      expect(requirePermission).toHaveBeenCalledWith('user1', 'update', 'staff', 's1');
      expect(assignSubjectToStaff).toHaveBeenCalledWith(input);
      expect(logAuditEvent).toHaveBeenCalledWith(expect.objectContaining({
        action: 'staff.subject_assigned',
      }));
    });
  });

  describe('useRemoveSubjectAssignment', () => {
    it('should remove subject assignment with permission check', async () => {
      const wrapper = createWrapper();
      const { result } = renderHook(() => useRemoveSubjectAssignment(), { wrapper });

      await act(async () => {
        await result.current.mutateAsync('assign1');
      });

      expect(requirePermission).toHaveBeenCalledWith('user1', 'update', 'staff');
      expect(removeSubjectAssignment).toHaveBeenCalledWith('assign1');
      expect(logAuditEvent).toHaveBeenCalledWith(expect.objectContaining({
        action: 'staff.subject_removed',
        entityId: 'assign1',
      }));
    });
  });

  describe('useCreateLeaveRequest', () => {
    it('should create leave request with audit', async () => {
      const wrapper = createWrapper();
      const { result } = renderHook(() => useCreateLeaveRequest(), { wrapper });

      const input = { leave_type: 'annual', start_date: '2024-01-01', end_date: '2024-01-05', reason: 'Vacation' };
      await act(async () => {
        await result.current.mutateAsync(input);
      });

      expect(createLeaveRequest).toHaveBeenCalledWith({ ...input, intent_id: expect.any(String) });
      expect(logAuditEvent).toHaveBeenCalledWith(expect.objectContaining({
        action: 'leave_request.created',
      }));
    });
  });

  describe('useApproveLeaveRequest', () => {
    it('should approve leave request with permission and audit', async () => {
      const wrapper = createWrapper();
      const { result } = renderHook(() => useApproveLeaveRequest(), { wrapper });

      await act(async () => {
        await result.current.mutateAsync({ requestId: 'lr1', version: 4 });
      });

      expect(requirePermission).toHaveBeenCalledWith('user1', 'update', 'leave_requests', 'lr1');
      expect(approveLeaveRequest).toHaveBeenCalledWith('lr1', 'user1', expect.any(String), 4);
      expect(logAuditEvent).toHaveBeenCalledWith(expect.objectContaining({
        action: 'leave_request.approved',
      }));
    });
  });

  describe('useRejectLeaveRequest', () => {
    it('should reject leave request with permission and audit', async () => {
      const wrapper = createWrapper();
      const { result } = renderHook(() => useRejectLeaveRequest(), { wrapper });

      await act(async () => {
        await result.current.mutateAsync({ requestId: 'lr1', version: 4, reason: 'Insufficient staff' });
      });

      expect(requirePermission).toHaveBeenCalledWith('user1', 'update', 'leave_requests', 'lr1');
      expect(rejectLeaveRequest).toHaveBeenCalledWith('lr1', 'user1', 'Insufficient staff', expect.any(String), 4);
      expect(logAuditEvent).toHaveBeenCalledWith(expect.objectContaining({
        action: 'leave_request.rejected',
        details: { reason: 'Insufficient staff' },
      }));
    });
  });

  describe('live HR decisions: intent per version and stale-version recovery', () => {
    const stale = () =>
      Object.assign(new Error('Request failed with status code 409'), {
        isAxiosError: true,
        response: { status: 409, data: { success: false, error: { message: 'stale' } } },
      });

    it('reuses the intent for a retry of one version and mints another for a new version', async () => {
      vi.mocked(approveLeaveRequest).mockReset();
      vi.mocked(approveLeaveRequest)
        .mockRejectedValueOnce(new Error('timeout'))
        .mockResolvedValue({ id: 'lr1' } as never);
      const { result } = renderHook(() => useApproveLeaveRequest(), { wrapper: createWrapper() });
      await act(async () => { await result.current.mutateAsync({ requestId: 'lr1', version: 4 }).catch(() => undefined); });
      await act(async () => { await result.current.mutateAsync({ requestId: 'lr1', version: 4 }); });
      await act(async () => { await result.current.mutateAsync({ requestId: 'lr1', version: 5 }); });
      const [first, retry, next] = vi.mocked(approveLeaveRequest).mock.calls.map((c) => c[2]);
      expect(retry).toBe(first);
      expect(next).not.toBe(first);
    });

    it.each([
      ['approve', () => useApproveLeaveRequest(), approveLeaveRequest, { requestId: 'lr1', version: 4 }],
      ['reject', () => useRejectLeaveRequest(), rejectLeaveRequest, { requestId: 'lr1', version: 4, reason: 'No' }],
    ] as const)('a stale-version 409 on %s reloads the staff queries and says the request changed', async (_n, hook, api, input) => {
      const { toast } = await import('sonner');
      vi.mocked(toast.error).mockClear();
      vi.mocked(api).mockRejectedValueOnce(stale());
      const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
      const spy = vi.spyOn(qc, 'invalidateQueries');
      const wrap = ({ children }: { children: React.ReactNode }) =>
        React.createElement(QueryClientProvider, { client: qc }, children);
      const { result } = renderHook(() => hook(), { wrapper: wrap });
      await act(async () => { await (result.current.mutateAsync as (v: unknown) => Promise<unknown>)(input).catch(() => undefined); });
      expect(spy).toHaveBeenCalled();
      expect(vi.mocked(toast.error).mock.calls[0][0]).toMatch(/changed since you opened it/);
    });
  });

  // The department mutations deliberately carry NO client-side requirePermission
  // preflight (see src/tests/w002/departments.w002.test.tsx, which owns that
  // boundary). POST /auth/permissions/check evaluates the RAW user_roles strings
  // (backend/src/auth/permission-check.policy.ts: ADMIN_ROLES has no
  // 'school_admin'), while DepartmentsController is guarded by
  // @Roles(ADMIN, PRINCIPAL) behind a RolesGuard that NORMALIZES
  // school_admin -> admin. A preflight here therefore denied locally — and never
  // sent — a create the backend would have served. Authorization is enforced by
  // the endpoint; these tests assert the delivery + audit trail instead.

  describe('useCreateDepartment', () => {
    it('should create department via the guarded endpoint and audit', async () => {
      const wrapper = createWrapper();
      const { result } = renderHook(() => useCreateDepartment(), { wrapper });

      await act(async () => {
        await result.current.mutateAsync({ name: 'Math Dept' });
      });

      expect(vi.mocked(backendApi.post)).toHaveBeenCalledWith('/departments', { name: 'Math Dept' });
      expect(requirePermission).not.toHaveBeenCalled();
      expect(logAuditEvent).toHaveBeenCalledWith(expect.objectContaining({
        action: 'department.created',
        entityType: 'department',
        entityId: 'dept1',
        details: { name: 'Math Dept' },
      }));
    });
  });

  describe('useUpdateDepartment', () => {
    it('should update department via the guarded endpoint and audit', async () => {
      const wrapper = createWrapper();
      const { result } = renderHook(() => useUpdateDepartment(), { wrapper });

      await act(async () => {
        await result.current.mutateAsync({ id: 'd1', data: { name: 'Updated Dept' } });
      });

      expect(vi.mocked(backendApi.patch)).toHaveBeenCalledWith('/departments/d1', { name: 'Updated Dept' });
      expect(requirePermission).not.toHaveBeenCalled();
      expect(logAuditEvent).toHaveBeenCalledWith(expect.objectContaining({
        action: 'department.updated',
        entityType: 'department',
        entityId: 'd1',
        details: { updates: ['name'] },
      }));
    });
  });

  // =========================================================================
  // ERROR HANDLING
  // =========================================================================

  describe('mutation error handling', () => {
    it('useCreateStaff should call createStaff API on valid auth', async () => {
      const wrapper = createWrapper();
      const { result } = renderHook(() => useCreateStaff(), { wrapper });

      const input = { designation: 'Principal', first_name: 'New' } as Parameters<typeof createStaff>[0];
      await act(async () => {
        await result.current.mutateAsync(input);
      });

      expect(createStaff).toHaveBeenCalledWith(input);
    });

    it('useDeleteStaff should call deleteStaff API', async () => {
      const wrapper = createWrapper();
      const { result } = renderHook(() => useDeleteStaff(), { wrapper });

      await act(async () => {
        await result.current.mutateAsync('staff-to-delete');
      });

      expect(deleteStaff).toHaveBeenCalledWith('staff-to-delete');
    });
  });
});
