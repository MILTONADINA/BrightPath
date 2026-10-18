import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { backendApi } from '@/lib/api/backend-api-client';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { requirePermission } from '@/lib/authorization/checkPermissions';
import { logAuditEvent } from '@/lib/audit/auditLogger';
import { fetchAllRows } from '@/lib/api/pagination';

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
    // R58: the backend Int column is `total_days`; days_requested is the
    // mapped read field the HR pages render. The fetch maps total_days ->
    // days_requested (the prior pages read days_requested = undefined -> blank).
    total_days?: number;
    days_requested: number;
    reason: string;
    status: 'pending' | 'approved' | 'rejected' | 'cancelled';
    attachment_url?: string;
    approved_by?: string;
    approved_at?: string;
    rejection_reason?: string;
    created_at: string;
    updated_at: string;
    // R58: the findAll include nests the staff profile so the HR pages resolve
    // the staff NAME (staff has no first_name/last_name — names are on profiles).
    staff?: {
        id: string;
        staff_number?: string;
        profiles?: { full_name?: string } | null;
    } | null;
}

// R58: map the raw backend row (total_days) to the field the HR pages read
// (days_requested), preserving the nested staff for the name column.
function mapLeaveRequest(r: LeaveRequest): LeaveRequest {
    return { ...r, days_requested: r.days_requested ?? r.total_days ?? 0 };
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
    // R38-05: the backend CreateLeaveRequestDto whitelists `total_days`
    // (@IsNumber @Min(1) @Max(366)) and forbids non-whitelisted fields, so the
    // wire field MUST be `total_days`, not `days_requested` (the read column).
    total_days: number;
    reason: string;
    attachment_url?: string;
}

export function useLeaveRequests(status?: LeaveRequest['status']) {
    return useQuery({
        queryKey: ['leave-requests', status],
        queryFn: async () => {
            const rows = await fetchAllRows<LeaveRequest>((after) => backendApi.get('/staff/leave/requests', {
                params: { status, limit: 100, after },
            }), { resource: 'Leave request register' });
            return rows.map(mapLeaveRequest);
        },
    });
}

export function useLeaveRequestsByStaff(staffId: string) {
    return useQuery({
        queryKey: ['leave-requests', 'staff', staffId],
        queryFn: async () => {
            const rows = await fetchAllRows<LeaveRequest>((after) => backendApi.get(`/staff/leave/requests/staff/${staffId}`, {
                params: { limit: 100, after },
            }), { resource: 'Staff leave request history' });
            return rows.map(mapLeaveRequest);
        },
        enabled: !!staffId,
    });
}

export function useLeaveBalance(staffId: string) {
    return useQuery({
        queryKey: ['leave-balance', staffId],
        queryFn: async () => {
            const { data } = await backendApi.get<LeaveBalance[]>(`/staff/leave/balance/${staffId}`);
            return Array.isArray(data) ? data : (((data as unknown) as { data?: LeaveBalance[] })?.data ?? []);
        },
        enabled: !!staffId,
    });
}

export function useCreateLeaveRequest() {
    const queryClient = useQueryClient();
    const { profile } = useAuth();

    return useMutation({
        mutationFn: async (data: CreateLeaveRequestInput) => {
            if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

            await requirePermission(profile.id, "create", "leave_requests");

            const { data: res } = await backendApi.post<LeaveRequest>('/staff/leave/requests', data);
            const leaveRequest = (((res as unknown) as { data?: LeaveRequest })?.data ?? res) as LeaveRequest;

            await logAuditEvent({
                userId: profile.id,
                tenantId: profile.tenant_id,
                action: "leave_request.created",
                entityType: "leave_request",
                entityId: leaveRequest.id,
                details: { leaveType: data.leave_type, daysRequested: data.total_days },
            });

            return leaveRequest;
        },
        onSuccess: () => {
            toast.success('Leave request submitted successfully');
            return Promise.all([
              queryClient.invalidateQueries({ queryKey: ['leave-requests'] }),
              queryClient.invalidateQueries({ queryKey: ['leave-balance'] }),
            ]);
        },
        onError: (error: unknown) => {
            const err = error as ApiError;
            toast.error(err.response?.data?.message || 'Failed to submit leave request');
        },
    });
}

export function useApproveLeave() {
    const queryClient = useQueryClient();
    const { profile } = useAuth();

    return useMutation({
        mutationFn: async (id: string) => {
            if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

            await requirePermission(profile.id, "update", "leave_requests", id);

            const { data: res } = await backendApi.post<LeaveRequest>(`/staff/leave/requests/${id}/approve`);

            await logAuditEvent({
                userId: profile.id,
                tenantId: profile.tenant_id,
                action: "leave_request.approved",
                entityType: "leave_request",
                entityId: id,
                details: { approved: true },
            });

            return (((res as unknown) as { data?: LeaveRequest })?.data ?? res) as LeaveRequest;
        },
        onSuccess: () => {
            toast.success('Leave request approved');
            return Promise.all([
              queryClient.invalidateQueries({ queryKey: ['leave-requests'] }),
              queryClient.invalidateQueries({ queryKey: ['leave-balance'] }),
            ]);
        },
        onError: (error: unknown) => {
            const err = error as ApiError;
            toast.error(err.response?.data?.message || 'Failed to approve leave');
        },
    });
}

export function useRejectLeave() {
    const queryClient = useQueryClient();
    const { profile } = useAuth();

    return useMutation({
        mutationFn: async ({ id, reason }: { id: string; reason: string }) => {
            if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

            await requirePermission(profile.id, "update", "leave_requests", id);

            const { data: res } = await backendApi.post<LeaveRequest>(`/staff/leave/requests/${id}/reject`, { reason });

            await logAuditEvent({
                userId: profile.id,
                tenantId: profile.tenant_id,
                action: "leave_request.rejected",
                entityType: "leave_request",
                entityId: id,
                details: { rejected: true, reason },
            });

            return (((res as unknown) as { data?: LeaveRequest })?.data ?? res) as LeaveRequest;
        },
        onSuccess: () => {
            toast.success('Leave request rejected');
            return queryClient.invalidateQueries({ queryKey: ['leave-requests'] });
        },
        onError: (error: unknown) => {
            const err = error as ApiError;
            toast.error(err.response?.data?.message || 'Failed to reject leave');
        },
    });
}

export function useCancelLeave() {
    const queryClient = useQueryClient();
    const { profile } = useAuth();

    return useMutation({
        mutationFn: async (id: string) => {
            if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

            await requirePermission(profile.id, "update", "leave_requests", id);

            const { data: res } = await backendApi.post<LeaveRequest>(`/staff/leave/requests/${id}/cancel`);

            await logAuditEvent({
                userId: profile.id,
                tenantId: profile.tenant_id,
                action: "leave_request.cancelled",
                entityType: "leave_request",
                entityId: id,
                details: { cancelled: true },
            });

            return (((res as unknown) as { data?: LeaveRequest })?.data ?? res) as LeaveRequest;
        },
        onSuccess: () => {
            toast.success('Leave request cancelled');
            return Promise.all([
              queryClient.invalidateQueries({ queryKey: ['leave-requests'] }),
              queryClient.invalidateQueries({ queryKey: ['leave-balance'] }),
            ]);
        },
        onError: (error: unknown) => {
            const err = error as ApiError;
            toast.error(err.response?.data?.message || 'Failed to cancel leave');
        },
    });
}
