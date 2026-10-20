/**
 * React Query Hooks for Leave Management - with authorization
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { useLeaveIntent } from '@/hooks/useLeaveIntent';
import * as leaveApi from '@/lib/api/leave';
import { requirePermission } from '@/lib/authorization/checkPermissions';
import { logAuditEvent } from '@/lib/audit/auditLogger';

export type { LeaveRequest, LeaveBalance, CreateLeaveRequestInput } from '@/lib/api/leave';

// Queries
export function useLeaveRequests(status?: leaveApi.LeaveRequest['status']) {
  return useQuery({ queryKey: ['leave-requests', status], queryFn: () => leaveApi.fetchLeaveRequests(status) });
}

export function useLeaveRequestsByStaff(staffId: string) {
  return useQuery({ queryKey: ['leave-requests', 'staff', staffId], queryFn: () => leaveApi.fetchLeaveRequestsByStaff(staffId), enabled: !!staffId });
}

export function useLeaveBalance(staffId: string) {
  return useQuery({ queryKey: ['leave-balance', staffId], queryFn: () => leaveApi.fetchLeaveBalance(staffId), enabled: !!staffId });
}

// Mutations
export function useCreateLeaveRequest() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  const intents = useLeaveIntent();

  return useMutation({
    mutationFn: async (request: leaveApi.CreateLeaveRequestInput) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "leave_requests");
      const key = `create:${JSON.stringify(request)}`;
      const result = await leaveApi.createLeaveRequest({ ...request, intent_id: request.intent_id ?? intents.take(key) });
      intents.clear(key);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "leave_request.created", entityType: "leave_request", entityId: result?.id, details: { leaveType: request.leave_type, startDate: request.start_date } });
      return result;
    },
    onSuccess: () => { void Promise.all([queryClient.invalidateQueries({ queryKey: ['leave-requests'] }), queryClient.invalidateQueries({ queryKey: ['leave-balance'] })]); toast.success('Leave request submitted successfully'); },
    onError: (error: Error) => { toast.error(error.message || 'Failed to submit leave request'); },
  });
}

export function useApproveLeave() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  const intents = useLeaveIntent();

  return useMutation({
    mutationFn: async ({ id, version }: { id: string; version: number | undefined }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "leave_requests", id);
      const key = `approve:${id}:${version}`;
      const result = await leaveApi.approveLeaveRequest(id, profile.id, intents.take(key), version);
      intents.clear(key);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "leave_request.approved", entityType: "leave_request", entityId: id, details: { approved: true } });
      return result;
    },
    onSuccess: () => { void Promise.all([queryClient.invalidateQueries({ queryKey: ['leave-requests'] }), queryClient.invalidateQueries({ queryKey: ['leave-balance'] })]); toast.success('Leave request approved'); },
    onError: (error: Error) => { toast.error(error.message || 'Failed to approve leave'); },
  });
}

export function useRejectLeave() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  const intents = useLeaveIntent();

  return useMutation({
    mutationFn: async ({ id, version, reason }: { id: string; version: number | undefined; reason: string }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "leave_requests", id);
      const key = `reject:${id}:${version}:${reason}`;
      const result = await leaveApi.rejectLeaveRequest(id, reason, intents.take(key), version);
      intents.clear(key);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "leave_request.rejected", entityType: "leave_request", entityId: id, details: { rejected: true, reason } });
      return result;
    },
    onSuccess: () => { void queryClient.invalidateQueries({ queryKey: ['leave-requests'] }); toast.success('Leave request rejected'); },
    onError: (error: Error) => { toast.error(error.message || 'Failed to reject leave'); },
  });
}

export function useCancelLeave() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  const intents = useLeaveIntent();

  return useMutation({
    mutationFn: async (id: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "leave_requests", id);
      const key = `cancel:${id}`;
      const result = await leaveApi.cancelLeaveRequest(id, intents.take(key));
      intents.clear(key);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "leave_request.cancelled", entityType: "leave_request", entityId: id, details: { cancelled: true } });
      return result;
    },
    onSuccess: () => { void Promise.all([queryClient.invalidateQueries({ queryKey: ['leave-requests'] }), queryClient.invalidateQueries({ queryKey: ['leave-balance'] })]); toast.success('Leave request cancelled'); },
    onError: (error: Error) => { toast.error(error.message || 'Failed to cancel leave'); },
  });
}
