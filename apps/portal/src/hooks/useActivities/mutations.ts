/**
 * Activities - CRUD mutations
 */

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { backendApi } from '@/lib/backend-api';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import { requirePermission } from '@/lib/authorization/checkPermissions';
import { logAuditEvent } from '@/lib/audit/auditLogger';
import type { Activity, CreateActivityInput, UpdateActivityInput } from './types';

export const useCreateActivity = () => {
    const queryClient = useQueryClient();
    const { profile } = useAuth();

    return useMutation({
        mutationFn: async (input: CreateActivityInput): Promise<Activity> => {
            if (!profile?.id || !profile?.tenant_id) {
                throw new Error('Not authenticated');
            }

            await requirePermission(profile.id, "create", "extra_curricular_activities");

            const response = await backendApi.post<Activity>('/activities', input);

            await logAuditEvent({
                userId: profile.id,
                tenantId: profile.tenant_id,
                action: "activity.created",
                entityType: "activity",
                entityId: response.data.id,
                details: { name: input.activity_name, type: input.activity_type },
            });

            return response.data;
        },
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: ['extra-curricular-activities'] });
            toast.success('Activity created successfully');
        },
        onError: (error: Error) => {
            toast.error(`Failed to create activity: ${error.message}`);
        },
    });
};

export const useUpdateActivity = () => {
    const queryClient = useQueryClient();
    const { profile } = useAuth();

    return useMutation({
        mutationFn: async ({ id, data }: { id: string; data: UpdateActivityInput }): Promise<Activity> => {
            if (!profile?.id || !profile?.tenant_id) throw new Error('Not authenticated');

            await requirePermission(profile.id, "update", "extra_curricular_activities", id);

            const response = await backendApi.patch<Activity>(`/activities/${id}`, data);

            await logAuditEvent({
                userId: profile.id,
                tenantId: profile.tenant_id,
                action: "activity.updated",
                entityType: "activity",
                entityId: id,
                details: { updates: Object.keys(data) },
            });

            return response.data;
        },
        onSuccess: async (result) => {
            await queryClient.invalidateQueries({ queryKey: ['extra-curricular-activities'] });
            await queryClient.invalidateQueries({ queryKey: ['extra-curricular-activity', result.id] });
            toast.success('Activity updated successfully');
        },
        onError: (error: Error) => {
            toast.error(`Failed to update activity: ${error.message}`);
        },
    });
};

export const useDeleteActivity = () => {
    const queryClient = useQueryClient();
    const { profile } = useAuth();

    return useMutation({
        mutationFn: async (id: string): Promise<{ id: string }> => {
            if (!profile?.id || !profile?.tenant_id) throw new Error('Not authenticated');

            await requirePermission(profile.id, "delete", "extra_curricular_activities", id);

            await backendApi.delete(`/activities/${id}`);

            await logAuditEvent({
                userId: profile.id,
                tenantId: profile.tenant_id,
                action: "activity.deleted",
                entityType: "activity",
                entityId: id,
                details: { deleted: true },
            });

            return { id };
        },
        onSuccess: async (result) => {
            await queryClient.invalidateQueries({ queryKey: ['extra-curricular-activities'] });
            await queryClient.invalidateQueries({ queryKey: ['extra-curricular-activity', result.id] });
            toast.success('Activity deleted successfully');
        },
        onError: (error: Error) => {
            toast.error(`Failed to delete activity: ${error.message}`);
        },
    });
};
