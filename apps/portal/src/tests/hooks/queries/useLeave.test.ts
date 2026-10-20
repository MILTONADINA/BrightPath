/**
 * Tests for useLeave hooks (hooks/queries/useLeave.ts)
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, waitFor, cleanup, act } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/leave', () => ({
  fetchLeaveRequests: vi.fn().mockResolvedValue([{ id: 'lr1', status: 'pending' }]),
  fetchLeaveRequestsByStaff: vi.fn().mockResolvedValue([{ id: 'lr1' }]),
  fetchLeaveBalance: vi.fn().mockResolvedValue({ annual: 20, used: 5, remaining: 15 }),
  createLeaveRequest: vi.fn().mockResolvedValue({ id: 'lr1', leave_type: 'annual' }),
  approveLeaveRequest: vi.fn().mockResolvedValue({ id: 'lr1', status: 'approved' }),
  rejectLeaveRequest: vi.fn().mockResolvedValue({ id: 'lr1', status: 'rejected' }),
  cancelLeaveRequest: vi.fn().mockResolvedValue({ id: 'lr1', status: 'cancelled' }),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1' },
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
  useLeaveRequests,
  useLeaveRequestsByStaff,
  useLeaveBalance,
  useCreateLeaveRequest,
  useApproveLeave,
  useRejectLeave,
  useCancelLeave,
} from '@/hooks/queries/useLeave';

import * as leaveApi from '@/lib/api/leave';

describe('useLeave hooks', () => {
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

  describe('useLeaveRequests', () => {
    it('fetches leave requests', async () => {
      const { result } = renderHook(() => useLeaveRequests(), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.data).toEqual([{ id: 'lr1', status: 'pending' }]);
      expect(leaveApi.fetchLeaveRequests).toHaveBeenCalledWith(undefined);
    });

    it('fetches leave requests filtered by status', async () => {
      const { result } = renderHook(() => useLeaveRequests('approved'), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(leaveApi.fetchLeaveRequests).toHaveBeenCalledWith('approved');
    });
  });

  describe('useLeaveRequestsByStaff', () => {
    it('fetches leave requests for a staff member', async () => {
      const { result } = renderHook(() => useLeaveRequestsByStaff('staff1'), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(leaveApi.fetchLeaveRequestsByStaff).toHaveBeenCalledWith('staff1');
    });

    it('is disabled when staffId is empty', () => {
      const { result } = renderHook(() => useLeaveRequestsByStaff(''), { wrapper });
      expect(result.current.fetchStatus).toBe('idle');
    });
  });

  describe('useLeaveBalance', () => {
    it('fetches leave balance for staff', async () => {
      const { result } = renderHook(() => useLeaveBalance('staff1'), { wrapper });
      await waitFor(() => expect(result.current.isLoading).toBe(false));
      expect(result.current.data).toEqual({ annual: 20, used: 5, remaining: 15 });
      expect(leaveApi.fetchLeaveBalance).toHaveBeenCalledWith('staff1');
    });

    it('is disabled when staffId is empty', () => {
      const { result } = renderHook(() => useLeaveBalance(''), { wrapper });
      expect(result.current.fetchStatus).toBe('idle');
    });
  });

  describe('useCreateLeaveRequest', () => {
    it('creates a leave request', async () => {
      const { result } = renderHook(() => useCreateLeaveRequest(), { wrapper });
      await act(async () => {
        result.current.mutate({
          staff_id: 'staff1',
          leave_type: 'annual',
          start_date: '2026-05-01',
          end_date: '2026-05-05',
          reason: 'Vacation',
        } as Parameters<typeof result.current.mutate>[0]);
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(leaveApi.createLeaveRequest).toHaveBeenCalled();
    });
  });

  describe('useApproveLeave', () => {
    it('approves a leave request', async () => {
      const { result } = renderHook(() => useApproveLeave(), { wrapper });
      await act(async () => {
        result.current.mutate({ id: 'lr1', version: 4 });
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(leaveApi.approveLeaveRequest).toHaveBeenCalledWith('lr1', 'u1', expect.any(String), 4);
    });

    it('reuses the intent across a failed re-submit and mints a new one after success', async () => {
      vi.mocked(leaveApi.approveLeaveRequest).mockClear();
      vi.mocked(leaveApi.approveLeaveRequest).mockRejectedValueOnce(new Error('timeout'));
      const { result } = renderHook(() => useApproveLeave(), { wrapper });
      await act(async () => { result.current.mutate({ id: 'lr1', version: 4 }); });
      await waitFor(() => expect(result.current.isError).toBe(true));
      await act(async () => { result.current.mutate({ id: 'lr1', version: 4 }); });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      await act(async () => { result.current.mutate({ id: 'lr1', version: 4 }); });
      await waitFor(() => expect(leaveApi.approveLeaveRequest).toHaveBeenCalledTimes(3));
      const intents = vi.mocked(leaveApi.approveLeaveRequest).mock.calls.map((c) => c[2]);
      expect(intents[1]).toBe(intents[0]);
      expect(intents[2]).not.toBe(intents[0]);
    });
  });

  describe('useRejectLeave', () => {
    it('rejects a leave request', async () => {
      const { result } = renderHook(() => useRejectLeave(), { wrapper });
      await act(async () => {
        result.current.mutate({ id: 'lr1', version: 4, reason: 'Insufficient leave balance' });
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(leaveApi.rejectLeaveRequest).toHaveBeenCalledWith('lr1', 'Insufficient leave balance', expect.any(String), 4);
    });
  });

  describe('useCancelLeave', () => {
    it('cancels a leave request', async () => {
      const { result } = renderHook(() => useCancelLeave(), { wrapper });
      await act(async () => {
        result.current.mutate('lr1');
      });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(leaveApi.cancelLeaveRequest).toHaveBeenCalledWith('lr1', expect.any(String));
    });
  });
});
