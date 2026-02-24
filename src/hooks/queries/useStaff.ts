/**
 * React Query Hooks for Staff Management
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import {
    fetchStaff,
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
    type StaffListParams,
    type CreateStaffInput,
    type UpdateStaffInput,
    type Department,
} from '@/lib/api/staff';
import { requirePermission } from '@/lib/authorization/checkPermissions';
import { logAuditEvent } from '@/lib/audit/auditLogger';

// Query Keys
export const staffKeys = {
    all: ['staff'] as const,
    lists: () => [...staffKeys.all, 'list'] as const,
    list: (params: StaffListParams) => [...staffKeys.lists(), params] as const,
    details: () => [...staffKeys.all, 'detail'] as const,
    detail: (id: string) => [...staffKeys.details(), id] as const,
    assignments: (staffId: string, yearId?: string) =>
        [...staffKeys.all, 'assignments', staffId, yearId] as const,
    leaveRequests: (params: Record<string, unknown>) => [...staffKeys.all, 'leave', params] as const,
    leaveBalance: (staffId: string, year: number) =>
        [...staffKeys.all, 'balance', staffId, year] as const,
    stats: (orgId?: string) => [...staffKeys.all, 'stats', orgId] as const,
};

export function useStaff(params: StaffListParams = {}) {
    return useQuery({
        queryKey: staffKeys.list(params),
        queryFn: async () => {
            const response = await fetchStaff(params);
            // If response has data property (standard API response), return it.
            // Otherwise assume response itself is the data (fallback)
            // If response has data property (standard API response), return it.
            // Otherwise assume response itself is the data (fallback)
            const typedResponse = response as { data?: unknown };
            return typedResponse.data || response;
        },
    });
}

export function useStaffMember(id: string | undefined, enabled = true) {
    return useQuery({
        queryKey: staffKeys.detail(id!),
        queryFn: () => fetchStaffById(id!),
        enabled: !!id && enabled,
    });
}

export function useStaffStats(organizationId?: string) {
    return useQuery({
        queryKey: staffKeys.stats(organizationId),
        queryFn: () => getStaffStatistics(organizationId),
    });
}

export function useCreateStaff() {
    const queryClient = useQueryClient();
    const { profile } = useAuth();

    return useMutation({
        mutationFn: async (input: CreateStaffInput) => {
            if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

            await requirePermission(profile.id, "create", "staff");

            const result = await createStaff(input);

            await logAuditEvent({
                userId: profile.id,
                tenantId: profile.tenant_id,
                action: "staff.created",
                entityType: "staff",
                entityId: result?.id,
                details: { designation: input.designation },
            });

            return result;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: staffKeys.lists() });
            queryClient.invalidateQueries({ queryKey: staffKeys.stats() });
            toast.success("Staff member created successfully");
        },
        onError: (error: Error) => {
            toast.error(`Failed to create staff: ${error.message}`);
        },
    });
}

export function useUpdateStaff() {
    const queryClient = useQueryClient();
    const { profile } = useAuth();

    return useMutation({
        mutationFn: async ({ id, data }: { id: string; data: UpdateStaffInput }) => {
            if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

            await requirePermission(profile.id, "update", "staff", id);

            const result = await updateStaff(id, data);

            await logAuditEvent({
                userId: profile.id,
                tenantId: profile.tenant_id,
                action: "staff.updated",
                entityType: "staff",
                entityId: id,
                details: { updates: Object.keys(data) },
            });

            return result;
        },
        onSuccess: (_, variables) => {
            queryClient.invalidateQueries({ queryKey: staffKeys.detail(variables.id) });
            queryClient.invalidateQueries({ queryKey: staffKeys.lists() });
            toast.success("Staff member updated successfully");
        },
        onError: (error: Error) => {
            toast.error(`Failed to update staff: ${error.message}`);
        },
    });
}

export function useDeleteStaff() {
    const queryClient = useQueryClient();
    const { profile } = useAuth();

    return useMutation({
        mutationFn: async (id: string) => {
            if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

            await requirePermission(profile.id, "delete", "staff", id);

            const result = await deleteStaff(id);

            await logAuditEvent({
                userId: profile.id,
                tenantId: profile.tenant_id,
                action: "staff.deleted",
                entityType: "staff",
                entityId: id,
                details: { deleted: true },
            });

            return result;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: staffKeys.all });
            toast.success("Staff member deleted successfully");
        },
        onError: (error: Error) => {
            toast.error(`Failed to delete staff: ${error.message}`);
        },
    });
}

export function useAssignSubject() {
    const queryClient = useQueryClient();
    const { profile } = useAuth();

    return useMutation({
        mutationFn: async (input: Parameters<typeof assignSubjectToStaff>[0]) => {
            if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

            await requirePermission(profile.id, "update", "staff", input.staff_id);

            const result = await assignSubjectToStaff(input);

            await logAuditEvent({
                userId: profile.id,
                tenantId: profile.tenant_id,
                action: "staff.subject_assigned",
                entityType: "staff_assignment",
                details: { staffId: input.staff_id, subjectId: input.subject_id },
            });

            return result;
        },
        onSuccess: (_, variables) => {
            queryClient.invalidateQueries({
                queryKey: staffKeys.assignments(variables.staff_id)
            });
            toast.success("Subject assigned successfully");
        },
        onError: (error: Error) => {
            toast.error(`Failed to assign subject: ${error.message}`);
        },
    });
}

export function useRemoveSubjectAssignment() {
    const queryClient = useQueryClient();
    const { profile } = useAuth();

    return useMutation({
        mutationFn: async (assignmentId: string) => {
            if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

            await requirePermission(profile.id, "update", "staff");

            const result = await removeSubjectAssignment(assignmentId);

            await logAuditEvent({
                userId: profile.id,
                tenantId: profile.tenant_id,
                action: "staff.subject_removed",
                entityType: "staff_assignment",
                entityId: assignmentId,
                details: { removed: true },
            });

            return result;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: staffKeys.all });
            toast.success("Subject assignment removed");
        },
        onError: (error: Error) => {
            toast.error(`Failed to remove assignment: ${error.message}`);
        },
    });
}

export function useStaffAssignments(staffId: string, academicYearId?: string) {
    return useQuery({
        queryKey: staffKeys.assignments(staffId, academicYearId),
        queryFn: () => fetchStaffAssignments(staffId, academicYearId),
        enabled: !!staffId,
    });
}

export function useCreateLeaveRequest() {
    const queryClient = useQueryClient();
    const { profile } = useAuth();

    return useMutation({
        mutationFn: async (input: Parameters<typeof createLeaveRequest>[0]) => {
            if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

            const result = await createLeaveRequest(input);

            await logAuditEvent({
                userId: profile.id,
                tenantId: profile.tenant_id,
                action: "leave_request.created",
                entityType: "leave_request",
                entityId: result?.id,
                details: { type: input.leave_type },
            });

            return result;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: staffKeys.all });
            toast.success("Leave request submitted");
        },
        onError: (error: Error) => {
            toast.error(`Failed to submit leave request: ${error.message}`);
        },
    });
}

export function useApproveLeaveRequest() {
    const queryClient = useQueryClient();
    const { user, profile } = useAuth();

    return useMutation({
        mutationFn: async (requestId: string) => {
            if (!user?.id || !profile?.tenant_id) throw new Error("Not authenticated");

            await requirePermission(user.id, "update", "leave_requests", requestId);

            const result = await approveLeaveRequest(requestId, user.id);

            await logAuditEvent({
                userId: user.id,
                tenantId: profile.tenant_id,
                action: "leave_request.approved",
                entityType: "leave_request",
                entityId: requestId,
                details: { approved: true },
            });

            return result;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: staffKeys.all });
            toast.success("Leave request approved");
        },
        onError: (error: Error) => {
            toast.error(`Failed to approve: ${error.message}`);
        },
    });
}

export function useRejectLeaveRequest() {
    const queryClient = useQueryClient();
    const { user, profile } = useAuth();

    return useMutation({
        mutationFn: async ({ requestId, reason }: { requestId: string; reason: string }) => {
            if (!user?.id || !profile?.tenant_id) throw new Error("Not authenticated");

            await requirePermission(user.id, "update", "leave_requests", requestId);

            const result = await rejectLeaveRequest(requestId, user.id, reason);

            await logAuditEvent({
                userId: user.id,
                tenantId: profile.tenant_id,
                action: "leave_request.rejected",
                entityType: "leave_request",
                entityId: requestId,
                details: { reason },
            });

            return result;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: staffKeys.all });
            toast.success("Leave request rejected");
        },
        onError: (error: Error) => {
            toast.error(`Failed to reject: ${error.message}`);
        },
    });
}

export function useLeaveRequests(params: {
    staffId?: string;
    status?: string;
    year?: number;
}) {
    return useQuery({
        queryKey: staffKeys.leaveRequests(params),
        queryFn: () => fetchLeaveRequests(params),
    });
}

export function useStaffLeaveBalance(staffId: string, year: number) {
    return useQuery({
        queryKey: staffKeys.leaveBalance(staffId, year),
        queryFn: () => getStaffLeaveBalance(staffId, year),
        enabled: !!staffId && !!year,
    });
}

// ... Additional hooks migrated from legacy useStaff.ts ...

export function useDepartments(tenantId?: string, schoolId?: string) {
  const { profile } = useAuth();
  const tId = tenantId ?? profile?.tenant_id;
  const sId = schoolId ?? profile?.school_id;
  
  return useQuery({
    queryKey: ['departments', tId, sId],
    queryFn: () => fetchDepartments(tId!, sId!),
    enabled: !!tId && !!sId,
    staleTime: 10 * 60 * 1000, 
  });
}

export function useCreateDepartment() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (data: { name: string; code?: string; description?: string; type?: "academic" | "administrative"; tags?: string[] }) => {
      if (!profile?.id || !profile?.tenant_id) {
        throw new Error("Not authenticated");
      }

      await requirePermission(profile.id, "create", "departments");

      const { backendApi } = await import('@/lib/backend-api');
      const response = await backendApi.post('/departments', data);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "department.created",
        entityType: "department",
        entityId: response.data?.id,
        details: { name: data.name },
      });

      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['departments'] });
      toast.success("Department created successfully");
    },
    onError: (error: Error) => {
      toast.error(`Failed to create department: ${error.message}`);
    },
  });
}

export function useUpdateDepartment() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: { name?: string; code?: string; description?: string; type?: "academic" | "administrative"; tags?: string[] } }) => {
      if (!profile?.id || !profile?.tenant_id) {
        throw new Error("Not authenticated");
      }

      await requirePermission(profile.id, "update", "departments", id);

      const { backendApi } = await import('@/lib/backend-api');
      const response = await backendApi.put(`/departments/${id}`, data);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "department.updated",
        entityType: "department",
        entityId: id,
        details: { updates: Object.keys(data) },
      });

      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['departments'] });
      toast.success("Department updated successfully");
    },
    onError: (error: Error) => {
      toast.error(`Failed to update department: ${error.message}`);
    },
  });
}


