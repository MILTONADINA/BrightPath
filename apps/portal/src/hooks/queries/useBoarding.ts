/**
 * React Query Hooks for Boarding Management - with authorization
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import * as boardingApi from '@/lib/api/boarding';
import { requirePermission } from '@/lib/authorization/checkPermissions';
import { logAuditEvent } from '@/lib/audit/auditLogger';

export type { Dormitory, Room, BedAllocation, ExeatRequest } from '@/lib/api/boarding';

// Queries
export function useDormitories() { return useQuery({ queryKey: ['dormitories'], queryFn: boardingApi.fetchDormitories }); }
export function useDormitory(id: string) { return useQuery({ queryKey: ['dormitories', id], queryFn: () => boardingApi.fetchDormitoryById(id), enabled: !!id }); }
export function useRooms(dormitoryId: string) { return useQuery({ queryKey: ['rooms', dormitoryId], queryFn: () => boardingApi.fetchRooms(dormitoryId), enabled: !!dormitoryId }); }
export function useBedAllocations(roomId?: string) { return useQuery({ queryKey: ['bed-allocations', roomId], queryFn: () => boardingApi.fetchBedAllocations(roomId) }); }
export function useBoardingStats() { return useQuery({ queryKey: ['boarding-stats'], queryFn: boardingApi.getBoardingStats }); }
export function useExeatRequests(status?: boardingApi.ExeatRequest['status']) { return useQuery({ queryKey: ['exeat-requests', status], queryFn: () => boardingApi.fetchExeatRequests(status) }); }

// Mutations
export function useCreateDormitory() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async (dormitory: Parameters<typeof boardingApi.createDormitory>[0]) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "dormitories");
      const result = await boardingApi.createDormitory(dormitory);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "dormitory.created", entityType: "dormitory", entityId: result?.id, details: { name: dormitory.dormitory_name } });
      return result;
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ['dormitories'] }); toast.success('Dormitory created successfully'); },
    onError: (error: Error) => { toast.error(error.message || 'Failed to create dormitory'); },
  });
}

export function useCreateRoom() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async (room: Parameters<typeof boardingApi.createRoom>[0]) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "rooms");
      const result = await boardingApi.createRoom(room);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "room.created", entityType: "room", entityId: result?.id, details: { roomNumber: room.room_number } });
      return result;
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ['rooms'] }); toast.success('Room created successfully'); },
    onError: (error: Error) => { toast.error(error.message || 'Failed to create room'); },
  });
}

export function useAllocateBed() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async (allocation: Parameters<typeof boardingApi.allocateBed>[0]) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "bed_allocations");
      const result = await boardingApi.allocateBed(allocation);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "bed.allocated", entityType: "bed_allocation", entityId: result?.id, details: { studentId: allocation.student_id, roomId: allocation.room_id } });
      return result;
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ['bed-allocations'] }); toast.success('Bed allocated successfully'); },
    onError: (error: Error) => { toast.error(error.message || 'Failed to allocate bed'); },
  });
}

export function useEndBedAllocation() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async (allocationId: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "bed_allocations", allocationId);
      const result = await boardingApi.endBedAllocation(allocationId);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "bed_allocation.ended", entityType: "bed_allocation", entityId: allocationId, details: { ended: true } });
      return result;
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ['bed-allocations'] }); toast.success('Bed allocation ended'); },
    onError: (error: Error) => { toast.error(error.message || 'Failed to end allocation'); },
  });
}

export function useCreateExeatRequest() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async (exeat: Parameters<typeof boardingApi.createExeatRequest>[0]) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "exeat_requests");
      const result = await boardingApi.createExeatRequest(exeat);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "exeat_request.created", entityType: "exeat_request", entityId: result?.id, details: { studentId: exeat.student_id } });
      return result;
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ['exeat-requests'] }); toast.success('Exeat request submitted'); },
    onError: (error: Error) => { toast.error(error.message || 'Failed to submit request'); },
  });
}

export function useApproveExeat() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async (id: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "exeat_requests", id);
      const result = await boardingApi.approveExeat(id, profile.id);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "exeat_request.approved", entityType: "exeat_request", entityId: id, details: { approved: true } });
      return result;
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ['exeat-requests'] }); toast.success('Exeat approved'); },
    onError: (error: Error) => { toast.error(error.message || 'Failed to approve'); },
  });
}

export function useRejectExeat() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async (id: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "exeat_requests", id);
      const result = await boardingApi.rejectExeat(id);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "exeat_request.rejected", entityType: "exeat_request", entityId: id, details: { rejected: true } });
      return result;
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ['exeat-requests'] }); toast.success('Exeat rejected'); },
    onError: (error: Error) => { toast.error(error.message || 'Failed to reject'); },
  });
}

export function useReturnFromExeat() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async (id: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "exeat_requests", id);
      const result = await boardingApi.returnFromExeat(id);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "exeat.student_returned", entityType: "exeat_request", entityId: id, details: { returned: true } });
      return result;
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ['exeat-requests'] }); toast.success('Student marked as returned'); },
    onError: (error: Error) => { toast.error(error.message || 'Failed to mark return'); },
  });
}
