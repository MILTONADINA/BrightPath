/**
 * React Query Hooks for Staff Management
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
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
    type StaffListParams,
    type CreateStaffInput,
    type UpdateStaffInput,
} from '@/lib/api/staff';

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

/**
 * Fetch staff list
 */
export function useStaff(params: StaffListParams = {}) {
    return useQuery({
        queryKey: staffKeys.list(params),
        queryFn: () => fetchStaff(params),
    });
}

/**
 * Fetch single staff member
 */
export function useStaffMember(id: string | undefined, enabled = true) {
    return useQuery({
        queryKey: staffKeys.detail(id!),
        queryFn: () => fetchStaffById(id!),
        enabled: !!id && enabled,
    });
}

/**
 * Fetch staff statistics
 */
export function useStaffStatistics(organizationId?: string) {
    return useQuery({
        queryKey: staffKeys.stats(organizationId),
        queryFn: () => getStaffStatistics(organizationId),
    });
}

/**
 * Create staff member
 */
export function useCreateStaff() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: createStaff,
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: staffKeys.lists() });
            queryClient.invalidateQueries({ queryKey: staffKeys.stats() });
        },
    });
}

/**
 * Update staff member
 */
export function useUpdateStaff() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: ({ id, data }: { id: string; data: UpdateStaffInput }) =>
            updateStaff(id, data),
        onSuccess: (_, variables) => {
            queryClient.invalidateQueries({ queryKey: staffKeys.detail(variables.id) });
            queryClient.invalidateQueries({ queryKey: staffKeys.lists() });
        },
    });
}

/**
 * Delete staff member
 */
export function useDeleteStaff() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: deleteStaff,
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: staffKeys.all });
        },
    });
}

/**
 * Assign subject to staff
 */
export function useAssignSubject() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: assignSubjectToStaff,
        onSuccess: (_, variables) => {
            queryClient.invalidateQueries({
                queryKey: staffKeys.assignments(variables.staff_id)
            });
        },
    });
}

/**
 * Remove subject assignment
 */
export function useRemoveSubjectAssignment() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: removeSubjectAssignment,
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: staffKeys.all });
        },
    });
}

/**
 * Fetch staff assignments
 */
export function useStaffAssignments(staffId: string, academicYearId?: string) {
    return useQuery({
        queryKey: staffKeys.assignments(staffId, academicYearId),
        queryFn: () => fetchStaffAssignments(staffId, academicYearId),
        enabled: !!staffId,
    });
}

/**
 * Create leave request
 */
export function useCreateLeaveRequest() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: createLeaveRequest,
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: staffKeys.all });
        },
    });
}

/**
 * Approve leave request
 */
export function useApproveLeaveRequest() {
    const queryClient = useQueryClient();
    const { user } = useAuth();

    return useMutation({
        mutationFn: (requestId: string) => approveLeaveRequest(requestId, user?.id || ''),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: staffKeys.all });
        },
    });
}

/**
 * Reject leave request
 */
export function useRejectLeaveRequest() {
    const queryClient = useQueryClient();
    const { user } = useAuth();

    return useMutation({
        mutationFn: ({ requestId, reason }: { requestId: string; reason: string }) =>
            rejectLeaveRequest(requestId, user?.id || '', reason),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: staffKeys.all });
        },
    });
}

/**
 * Fetch leave requests
 */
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

/**
 * Fetch staff leave balance
 */
export function useStaffLeaveBalance(staffId: string, year: number) {
    return useQuery({
        queryKey: staffKeys.leaveBalance(staffId, year),
        queryFn: () => getStaffLeaveBalance(staffId, year),
        enabled: !!staffId && !!year,
    });
}
