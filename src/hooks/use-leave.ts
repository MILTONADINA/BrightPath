import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { toast } from 'sonner';

interface ApiError {
    response?: { data?: { message?: string } };
}

export interface LeaveRequest {
    id: string;
    tenant_id: string;
    staff_id: string;
    leave_type: 'annual' | 'sick' | 'maternity' | 'paternity' | 'bereavement' | 'study' | 'unpaid' | 'other';
    start_date: string;
    end_date: string;
    days_requested: number;
    reason: string;
    status: 'pending' | 'approved' | 'rejected' | 'cancelled';
    attachment_url?: string;
    approved_by?: string;
    approved_at?: string;
    rejection_reason?: string;
    created_at: string;
    updated_at: string;
}

export interface LeaveBalance {
    id: string;
    tenant_id: string;
    staff_id: string;
    leave_type: LeaveRequest['leave_type'];
    academic_year_id?: string;
    total_days: number;
    used_days: number;
    remaining_days: number;
    created_at: string;
    updated_at: string;
}

export interface CreateLeaveRequestInput {
    staff_id: string;
    leave_type: LeaveRequest['leave_type'];
    start_date: string;
    end_date: string;
    days_requested: number;
    reason: string;
    attachment_url?: string;
}

export function useLeaveRequests(status?: LeaveRequest['status']) {
    return useQuery({
        queryKey: ['leave-requests', status],
        queryFn: async () => {
            const params = status ? `?status=${status}` : '';
            const response = await api.get<LeaveRequest[]>(`/staff/leave/requests${params}`);
            return response.data;
        },
    });
}

export function useLeaveRequestsByStaff(staffId: string) {
    return useQuery({
        queryKey: ['leave-requests', 'staff', staffId],
        queryFn: async () => {
            const response = await api.get<LeaveRequest[]>(`/staff/leave/requests/staff/${staffId}`);
            return response.data;
        },
        enabled: !!staffId,
    });
}

export function useLeaveBalance(staffId: string) {
    return useQuery({
        queryKey: ['leave-balance', staffId],
        queryFn: async () => {
            const response = await api.get<LeaveBalance[]>(`/staff/leave/balance/${staffId}`);
            return response.data;
        },
        enabled: !!staffId,
    });
}

export function useCreateLeaveRequest() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (data: CreateLeaveRequestInput) => {
            const response = await api.post<LeaveRequest>('/staff/leave/requests', data);
            return response.data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['leave-requests'] });
            queryClient.invalidateQueries({ queryKey: ['leave-balance'] });
            toast.success('Leave request submitted successfully');
        },
        onError: (error: unknown) => {
            const err = error as ApiError;
            toast.error(err.response?.data?.message || 'Failed to submit leave request');
        },
    });
}

export function useApproveLeave() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (id: string) => {
            const response = await api.post<LeaveRequest>(`/staff/leave/requests/${id}/approve`);
            return response.data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['leave-requests'] });
            queryClient.invalidateQueries({ queryKey: ['leave-balance'] });
            toast.success('Leave request approved');
        },
        onError: (error: unknown) => {
            const err = error as ApiError;
            toast.error(err.response?.data?.message || 'Failed to approve leave');
        },
    });
}

export function useRejectLeave() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({ id, reason }: { id: string; reason: string }) => {
            const response = await api.post<LeaveRequest>(`/staff/leave/requests/${id}/reject`, { reason });
            return response.data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['leave-requests'] });
            toast.success('Leave request rejected');
        },
        onError: (error: unknown) => {
            const err = error as ApiError;
            toast.error(err.response?.data?.message || 'Failed to reject leave');
        },
    });
}

export function useCancelLeave() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (id: string) => {
            const response = await api.post<LeaveRequest>(`/staff/leave/requests/${id}/cancel`);
            return response.data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['leave-requests'] });
            queryClient.invalidateQueries({ queryKey: ['leave-balance'] });
            toast.success('Leave request cancelled');
        },
        onError: (error: unknown) => {
            const err = error as ApiError;
            toast.error(err.response?.data?.message || 'Failed to cancel leave');
        },
    });
}
