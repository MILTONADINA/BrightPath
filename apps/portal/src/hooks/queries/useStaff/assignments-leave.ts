/**
 * Staff - subject assignments and leave requests
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import {
    assignSubjectToStaff,
    removeSubjectAssignment,
    fetchStaffAssignments,
    createLeaveRequest,
    approveLeaveRequest,
    rejectLeaveRequest,
    fetchLeaveRequests,
    getStaffLeaveBalance,
} from '@/lib/api/staff';
import { requirePermission } from '@/lib/authorization/checkPermissions';
import { logAuditEvent } from '@/lib/audit/auditLogger';
import { staffKeys } from './keys';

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
