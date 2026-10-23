import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { backendApi } from '@/lib/api/backend-api-client';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { describeDecisionFailure } from '@/hooks/useLeaveDecisionMutations';
import { useLeaveIntent } from '@/hooks/useLeaveIntent';
import { intentBody } from '@/lib/api/leave-intent';
import { requirePermission } from '@/lib/authorization/checkPermissions';
import { logAuditEvent } from '@/lib/audit/auditLogger';
import { fetchAllRows } from '@/lib/api/pagination';
import type {
    LeaveRequest as ApiLeaveRequest,
    LeaveBalance,
    CreateLeaveRequestInput,
} from '@/lib/api/leave';

interface ApiError {
    response?: { data?: { message?: string } };
}

/**
 * A request as the HR pages read it: the backend LeaveRequestResponseDto
 * (`requested_days` is an exact decimal string; `reason` reaches only the
 * requester and designated decider, a manager gets `reason_category`) plus
 * `days_requested`, its numeric form for display and sums.
 */
export interface LeaveRequest extends ApiLeaveRequest {
    days_requested: number | null;
}

// The page rows carry `requested_days`, a decimal string. A missing or
// unparseable value stays null rather than becoming a silent zero.
function mapLeaveRequest(r: ApiLeaveRequest): LeaveRequest {
    const days = r.requested_days === undefined ? Number.NaN : Number(r.requested_days);
    return { ...r, days_requested: Number.isFinite(days) ? days : null };
}

export type { LeaveBalance, CreateLeaveRequestInput };

export function useLeaveRequests(status?: LeaveRequest['status']) {
    return useQuery({
        queryKey: ['leave-requests', status],
        queryFn: async () => {
            const rows = await fetchAllRows<ApiLeaveRequest>((after) => backendApi.get('/staff/leave/requests', {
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
            const rows = await fetchAllRows<ApiLeaveRequest>((after) => backendApi.get(`/staff/leave/requests/staff/${staffId}`, {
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
            const { data } = await backendApi.get<LeaveBalance[] | { data: LeaveBalance[] }>(`/staff/leave/balance/${staffId}`);
            return Array.isArray(data) ? data : (data.data ?? []);
        },
        enabled: !!staffId,
    });
}

export function useCreateLeaveRequest() {
    const queryClient = useQueryClient();
    const { profile } = useAuth();
    const intents = useLeaveIntent();

    return useMutation({
        mutationFn: async (data: CreateLeaveRequestInput) => {
            if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

            await requirePermission(profile.id, "create", "leave_requests");

            const key = `create:${JSON.stringify(data)}`;
            const body = { ...data, intent_id: data.intent_id ?? intents.take(key) };
            const { data: res } = await backendApi.post<ApiLeaveRequest>('/staff/leave/requests', body);
            intents.clear(key);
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
            void Promise.all([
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

function requireVersion(version: number | undefined): number {
    // A decision without the reviewed version would approve blind.
    if (!Number.isInteger(version) || (version as number) < 1) {
        throw new Error('This leave request has no version; reload and try again');
    }
    return version as number;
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
            const { data: res } = await backendApi.post<ApiLeaveRequest>(`/staff/leave/requests/${id}/decisions`, {
                decision: 'APPROVED',
                expected_version: requireVersion(version),
                ...intentBody(intents.take(key)),
            });
            intents.clear(key);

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
            void Promise.all([
              queryClient.invalidateQueries({ queryKey: ['leave-requests'] }),
              queryClient.invalidateQueries({ queryKey: ['leave-balance'] }),
            ]);
        },
        onError: (error: Error) => {
            // A stale-version 409 keeps every retry failing until the list reloads.
            void queryClient.invalidateQueries({ queryKey: ['leave-requests'] });
            toast.error(describeDecisionFailure('approve leave', error));
        },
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
            const { data: res } = await backendApi.post<ApiLeaveRequest>(`/staff/leave/requests/${id}/decisions`, {
                decision: 'REJECTED',
                expected_version: requireVersion(version),
                reason,
                ...intentBody(intents.take(key)),
            });
            intents.clear(key);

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
            void queryClient.invalidateQueries({ queryKey: ['leave-requests'] });
        },
        onError: (error: Error) => {
            void queryClient.invalidateQueries({ queryKey: ['leave-requests'] });
            toast.error(describeDecisionFailure('reject leave', error));
        },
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
            const { data: res } = await backendApi.post<ApiLeaveRequest>(`/staff/leave/requests/${id}/cancel`, intentBody(intents.take(key)));
            intents.clear(key);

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
            void Promise.all([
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
