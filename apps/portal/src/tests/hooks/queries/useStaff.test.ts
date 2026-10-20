/**
 * Tests for useStaff hooks (hooks/queries/useStaff.ts)
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, waitFor, cleanup, act } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/staff', () => ({
  fetchStaff: vi.fn().mockResolvedValue([{ id: 'st1', first_name: 'John' }]),
  fetchStaffById: vi.fn().mockResolvedValue({ id: 'st1', first_name: 'John' }),
  createStaff: vi.fn().mockResolvedValue({ id: 'st1', designation: 'Teacher' }),
  updateStaff: vi.fn().mockResolvedValue({ id: 'st1', designation: 'Head Teacher' }),
  deleteStaff: vi.fn().mockResolvedValue(undefined),
  assignSubjectToStaff: vi.fn().mockResolvedValue({ id: 'assign1' }),
  removeSubjectAssignment: vi.fn().mockResolvedValue(undefined),
  fetchStaffAssignments: vi.fn().mockResolvedValue([{ id: 'assign1' }]),
  createLeaveRequest: vi.fn().mockResolvedValue({ id: 'lr1' }),
  approveLeaveRequest: vi.fn().mockResolvedValue({ id: 'lr1', status: 'approved' }),
  rejectLeaveRequest: vi.fn().mockResolvedValue({ id: 'lr1', status: 'rejected' }),
  fetchLeaveRequests: vi.fn().mockResolvedValue([{ id: 'lr1' }]),
  getStaffLeaveBalance: vi.fn().mockResolvedValue({ annual: 20, remaining: 15 }),
  getStaffStatistics: vi.fn().mockResolvedValue({ total: 40, active: 38 }),
  fetchDepartments: vi.fn().mockResolvedValue([{ id: 'dept1', name: 'Science' }]),
  _type: undefined,
}));

vi.mock('@/lib/backend-api', () => ({
  backendApi: {
    post: vi.fn().mockResolvedValue({ data: { id: 'dept1', name: 'Science' } }),
    put: vi.fn().mockResolvedValue({ data: { id: 'dept1', name: 'Updated' } }),
  },
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1', school_id: 'school1' },
    user: { id: 'u1' },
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
  useStaff,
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
} from '@/hooks/queries/useStaff';

import * as staffApi from '@/lib/api/staff';

describe('useStaff hooks', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false, gcTime: 0 },
        mutations: { retry: false, gcTime: 0 },
      },
    });
  });

  afterEach(() => {
    cleanup();
    queryClient.clear();
  });

  const wrapper = ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: queryClient }, children);

  describe('useStaff', () => {
    it('fetches staff list', async () => {
      const { result } = renderHook(() => useStaff(), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(staffApi.fetchStaff).toHaveBeenCalledWith({});
    });

    it('fetches staff with params', async () => {
      const { result } = renderHook(() => useStaff({ role: 'teacher' }), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(staffApi.fetchStaff).toHaveBeenCalledWith({ role: 'teacher' });
    });
  });

  describe('useStaffMember', () => {
    it('fetches a staff member by id', async () => {
      const { result } = renderHook(() => useStaffMember('st1'), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(staffApi.fetchStaffById).toHaveBeenCalledWith('st1');
    });

    it('is disabled when id is undefined', () => {
      const { result } = renderHook(() => useStaffMember(undefined), { wrapper });
      expect(result.current.fetchStatus).toBe('idle');
    });
  });

  describe('useStaffStats', () => {
    it('fetches staff statistics', async () => {
      const { result } = renderHook(() => useStaffStats(), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(staffApi.getStaffStatistics).toHaveBeenCalled();
    });
  });

  describe('useCreateStaff', () => {
    it('creates a staff member', async () => {
      const { result } = renderHook(() => useCreateStaff(), { wrapper });
      await act(async () => {
        result.current.mutate({ designation: 'Teacher' } as Parameters<typeof result.current.mutate>[0]);
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(staffApi.createStaff).toHaveBeenCalled();
    });
  });

  describe('useUpdateStaff', () => {
    it('updates a staff member', async () => {
      const { result } = renderHook(() => useUpdateStaff(), { wrapper });
      await act(async () => {
        result.current.mutate({ id: 'st1', data: { designation: 'Head Teacher' } as Parameters<typeof result.current.mutate>[0]['data'] });
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(staffApi.updateStaff).toHaveBeenCalledWith('st1', { designation: 'Head Teacher' });
    });
  });

  describe('useDeleteStaff', () => {
    it('deletes a staff member', async () => {
      const { result } = renderHook(() => useDeleteStaff(), { wrapper });
      await act(async () => {
        result.current.mutate('st1');
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(staffApi.deleteStaff).toHaveBeenCalledWith('st1');
    });
  });

  describe('useAssignSubject', () => {
    it('assigns a subject to a staff member', async () => {
      const { result } = renderHook(() => useAssignSubject(), { wrapper });
      await act(async () => {
        result.current.mutate({ staffId: 'st1', subjectId: 'sub1' } as Parameters<typeof result.current.mutate>[0]);
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(staffApi.assignSubjectToStaff).toHaveBeenCalled();
    });
  });

  describe('useRemoveSubjectAssignment', () => {
    it('removes a subject assignment', async () => {
      const { result } = renderHook(() => useRemoveSubjectAssignment(), { wrapper });
      await act(async () => {
        result.current.mutate('assign1');
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(staffApi.removeSubjectAssignment).toHaveBeenCalledWith('assign1');
    });
  });

  describe('useStaffAssignments', () => {
    it('fetches staff assignments', async () => {
      const { result } = renderHook(() => useStaffAssignments('st1'), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(staffApi.fetchStaffAssignments).toHaveBeenCalledWith('st1', undefined);
    });

    it('is disabled when staffId is empty', () => {
      const { result } = renderHook(() => useStaffAssignments(''), { wrapper });
      expect(result.current.fetchStatus).toBe('idle');
    });
  });

  describe('useCreateLeaveRequest', () => {
    it('creates a leave request', async () => {
      const { result } = renderHook(() => useCreateLeaveRequest(), { wrapper });
      await act(async () => {
        result.current.mutate({ leave_type: 'annual', start_date: '2026-05-01' } as Parameters<typeof result.current.mutate>[0]);
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(staffApi.createLeaveRequest).toHaveBeenCalled();
    });
  });

  describe('useApproveLeaveRequest', () => {
    it('approves a leave request', async () => {
      const { result } = renderHook(() => useApproveLeaveRequest(), { wrapper });
      await act(async () => {
        result.current.mutate({ requestId: 'lr1', version: 4 });
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(staffApi.approveLeaveRequest).toHaveBeenCalledWith('lr1', 'u1', expect.any(String), 4);
    });
  });

  describe('useRejectLeaveRequest', () => {
    it('rejects a leave request', async () => {
      const { result } = renderHook(() => useRejectLeaveRequest(), { wrapper });
      await act(async () => {
        result.current.mutate({ requestId: 'lr1', version: 4, reason: 'Staff shortage' });
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(staffApi.rejectLeaveRequest).toHaveBeenCalledWith('lr1', 'u1', 'Staff shortage', expect.any(String), 4);
    });
  });

  describe('useLeaveRequests', () => {
    it('fetches leave requests', async () => {
      const { result } = renderHook(() => useLeaveRequests({}), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(staffApi.fetchLeaveRequests).toHaveBeenCalledWith({});
    });

    it('accepts the partially_approved status the API returns', async () => {
      const { result } = renderHook(() => useLeaveRequests({ status: 'partially_approved' }), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.isError).toBe(false);
      expect(staffApi.fetchLeaveRequests).toHaveBeenCalledWith({ status: 'partially_approved' });
    });
  });

  describe('useStaffLeaveBalance', () => {
    it('fetches staff leave balance', async () => {
      const { result } = renderHook(() => useStaffLeaveBalance('st1', 2026), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(staffApi.getStaffLeaveBalance).toHaveBeenCalledWith('st1', 2026);
    });

    it('is disabled when staffId is empty', () => {
      const { result } = renderHook(() => useStaffLeaveBalance('', 2026), { wrapper });
      expect(result.current.fetchStatus).toBe('idle');
    });
  });

  describe('useDepartments', () => {
    it('fetches departments', async () => {
      const { result } = renderHook(() => useDepartments(), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(staffApi.fetchDepartments).toHaveBeenCalled();
    });
  });
});
