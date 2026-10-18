/**
 * Grades - assessment mutations
 */

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import {
    createAssessment,
    updateAssessment,
    deleteAssessment,
    updateAssessmentStatus,
    type Assessment,
} from '@/lib/api/grades';
import { requirePermission } from '@/lib/authorization/checkPermissions';
import { logAuditEvent } from '@/lib/audit/auditLogger';
import { assessmentKeys } from './keys';

export function useCreateAssessment() {
    const queryClient = useQueryClient();
    const { profile } = useAuth();

    return useMutation({
        mutationFn: async (input: Parameters<typeof createAssessment>[0]) => {
            if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

            await requirePermission(profile.id, "create", "assessments");

            const result = await createAssessment(input);

            await logAuditEvent({
                userId: profile.id,
                tenantId: profile.tenant_id,
                action: "assessment.created",
                entityType: "assessment",
                entityId: result?.id,
                details: { name: input.name, type: input.type },
            });

            return result;
        },
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: assessmentKeys.all });
            toast.success("Assessment created successfully");
        },
        onError: (error: Error) => {
            toast.error(`Failed to create assessment: ${error.message}`);
        },
    });
}

export function useUpdateAssessment() {
    const queryClient = useQueryClient();
    const { profile } = useAuth();

    return useMutation({
        mutationFn: async ({ id, data }: { id: string; data: Partial<Assessment> }) => {
            if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

            await requirePermission(profile.id, "update", "assessments", id);

            // 2-arg slice signature (tenant is JWT-derived server-side) — passing
            // tenant_id shifted `data` out and PATCHed a bare UUID string body.
            const result = await updateAssessment(id, data);

            await logAuditEvent({
                userId: profile.id,
                tenantId: profile.tenant_id,
                action: "assessment.updated",
                entityType: "assessment",
                entityId: id,
                details: { updates: Object.keys(data) },
            });

            return result;
        },
        onSuccess: async (_, variables) => {
            await Promise.all([
              queryClient.invalidateQueries({ queryKey: assessmentKeys.all }),
              queryClient.invalidateQueries({ queryKey: assessmentKeys.detail(variables.id) }),
            ]);
            toast.success("Assessment updated");
        },
        onError: (error: Error) => {
            toast.error(`Failed to update assessment: ${error.message}`);
        },
    });
}

export function useUpdateAssessmentStatus() {
    const queryClient = useQueryClient();
    const { user, profile } = useAuth();

    return useMutation({
        mutationFn: async ({ id, status }: { id: string; status: 'draft' | 'published' | 'submitted' | 'verified' | 'released' }) => {
            if (!user?.id || !profile?.tenant_id) throw new Error("Not authenticated");

            await requirePermission(user.id, "update", "assessments", id);

            // 2-arg slice signature — the stale 4-arg call bound status=tenant_id
            // (a UUID), which the backend @IsIn enum rejected → publish 400'd.
            const result = await updateAssessmentStatus(id, status);

            await logAuditEvent({
                userId: user.id,
                tenantId: profile.tenant_id,
                action: `assessment.status_${status}`,
                entityType: "assessment",
                entityId: id,
                details: { newStatus: status },
            });

            return result;
        },
        onSuccess: async (_, variables) => {
            await Promise.all([
              queryClient.invalidateQueries({ queryKey: assessmentKeys.all }),
              queryClient.invalidateQueries({ queryKey: assessmentKeys.detail(variables.id) }),
            ]);
            toast.success("Assessment status updated");
        },
        onError: (error: Error) => {
            toast.error(`Failed to update status: ${error.message}`);
        },
    });
}

export function useDeleteAssessment() {
    const queryClient = useQueryClient();
    const { profile } = useAuth();

    return useMutation({
        mutationFn: async (id: string) => {
            if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

            await requirePermission(profile.id, "delete", "assessments", id);

            const result = await deleteAssessment(id);

            await logAuditEvent({
                userId: profile.id,
                tenantId: profile.tenant_id,
                action: "assessment.deleted",
                entityType: "assessment",
                entityId: id,
                details: { deleted: true },
            });

            return result;
        },
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: assessmentKeys.all });
            toast.success("Assessment deleted");
        },
        onError: (error: Error) => {
            toast.error(`Failed to delete assessment: ${error.message}`);
        },
    });
}
