/**
 * Staff - core CRUD and queries
 */

import { useQuery, useMutation, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import {
    fetchStaff,
    fetchStaffPage,
    fetchStaffById,
    createStaff,
    updateStaff,
    deleteStaff,
    getStaffStatistics,
    type StaffListParams,
    type CreateStaffPayload,
    type UpdateStaffInput,
} from '@/lib/api/staff';
import { requirePermission } from '@/lib/authorization/checkPermissions';
import { logAuditEvent } from '@/lib/audit/auditLogger';
import { staffKeys } from './keys';

function invalidateStaffPageStats(queryClient: QueryClient) {
    // The mounted Staff page uses this legacy key; omitting it leaves its four
    // summary cards unchanged after the directory creates or deletes a member.
    queryClient.invalidateQueries({ queryKey: ['staff-stats'] });
}

export function useStaff(params: StaffListParams = {}) {
    return useQuery({
        queryKey: staffKeys.list(params),
        queryFn: () => fetchStaff(params),
    });
}

export function useStaffPage(params: StaffListParams = {}) {
    return useQuery({
        queryKey: [...staffKeys.list(params), 'page'],
        queryFn: () => fetchStaffPage(params),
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
        mutationFn: async (input: CreateStaffPayload) => {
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
            invalidateStaffPageStats(queryClient);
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
            invalidateStaffPageStats(queryClient);
            toast.success("Staff member deleted successfully");
        },
        onError: (error: Error) => {
            toast.error(`Failed to delete staff: ${error.message}`);
        },
    });
}
