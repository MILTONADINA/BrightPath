import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { backendApi } from "@/lib/backend-api";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import type { ClassFormAccess } from "@/hooks/useClassFormAccess";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";
import { fetchAllRows } from '@/lib/api/pagination';

export interface GradeLevel {
    id: string;
    name: string;
    code: string;
    level: number;
    /** NULL on a level written from a level structure, which states none. */
    education_level: string | null;
    tenant_id: string;
    organization_id?: string;
    created_at: string;
    updated_at: string;
}

export interface CreateGradeLevelInput {
    name: string;
    code: string;
    level: number;
    education_level: string;
    organization_id?: string;
}

/** The Grade Levels screen's create: one intent at one school. */
export type GradeLevelSetupInput = CreateGradeLevelInput & {
    organization_id: string;
    intent_id: string;
};

export type UpdateGradeLevelInput = Partial<CreateGradeLevelInput>;

/** `school` narrows the list to one held school; null reads nothing yet. */
export function useGradeLevels(form?: ClassFormAccess, school?: string | null) {
    const queryClient = useQueryClient();
    const { profile } = useAuth();

    const granted = form?.granted ?? false;
    const query = useQuery({
        queryKey: granted ? ['grade-levels', 'form'] : ['grade-levels', ...(school ? [school] : [])],
        enabled: (form?.ready ?? true) && school !== null,
        queryFn: async () => {
            if (granted) {
                // The grant's own read: the whole list, already in level order.
                const response = await backendApi.get<GradeLevel[]>('/classes/form/grade-levels');
                return response.data;
            }
            const rows = await fetchAllRows<GradeLevel>(async (after) => {
                const response = await backendApi.get<{ data: GradeLevel[]; meta: { hasMore: boolean; nextCursor: string | null } }>('/academic/grade-levels', { params: { limit: 100, after, ...(school ? { organization_id: school } : {}) } });
                return response;
            }, { resource: 'Grade-level vocabulary' });
            return rows.sort((a, b) => a.level - b.level || a.id.localeCompare(b.id));
        },
    });

    const useGradeLevel = (id: string) => {
        return useQuery({
            queryKey: ['grade-levels', id],
            queryFn: async () => {
                const response = await backendApi.get<GradeLevel>(`/academic/grade-levels/${id}`);
                return response.data;
            },
            enabled: !!id,
        });
    };

    const createMutation = useMutation({
        // No role check here: the stored grant admits, and the server decides.
        mutationFn: async (data: GradeLevelSetupInput) => {
            if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

            const response = await backendApi.post<GradeLevel>('/academic/grade-levels', data);

            await logAuditEvent({
                userId: profile.id,
                tenantId: profile.tenant_id,
                action: "grade_level.created",
                entityType: "grade_level",
                entityId: response.data.id,
                details: { name: data.name, level: data.level },
            });

            return response.data;
        },
        onSuccess: () => {
            void queryClient.invalidateQueries({ queryKey: ['grade-levels'] });
            toast.success('Grade level created successfully');
        },
        onError: (error: Error) => {
            toast.error(`Failed to create grade level: ${error.message}`);
        },
    });

    const updateMutation = useMutation({
        mutationFn: async ({ id, data }: { id: string; data: UpdateGradeLevelInput }) => {
            if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

            await requirePermission(profile.id, "update", "grade_levels", id);

            const response = await backendApi.patch<GradeLevel>(`/academic/grade-levels/${id}`, data);

            await logAuditEvent({
                userId: profile.id,
                tenantId: profile.tenant_id,
                action: "grade_level.updated",
                entityType: "grade_level",
                entityId: id,
                details: { updates: Object.keys(data) },
            });

            return response.data;
        },
        onSuccess: () => {
            void queryClient.invalidateQueries({ queryKey: ['grade-levels'] });
            toast.success('Grade level updated successfully');
        },
        onError: (error: Error) => {
            toast.error(`Failed to update grade level: ${error.message}`);
        },
    });

    const deleteMutation = useMutation({
        mutationFn: async (id: string) => {
            if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

            await requirePermission(profile.id, "delete", "grade_levels", id);

            await backendApi.delete(`/academic/grade-levels/${id}`);

            await logAuditEvent({
                userId: profile.id,
                tenantId: profile.tenant_id,
                action: "grade_level.deleted",
                entityType: "grade_level",
                entityId: id,
                details: { deleted: true },
            });
        },
        onSuccess: () => {
            void queryClient.invalidateQueries({ queryKey: ['grade-levels'] });
            toast.success('Grade level deleted successfully');
        },
        onError: (error: Error) => {
            toast.error(`Failed to delete grade level: ${error.message}`);
        },
    });

    return {
        gradeLevels: Array.isArray(query.data) ? query.data : [],
        isLoading: query.isLoading,
        error: query.error,
        useGradeLevel,
        createGradeLevel: createMutation.mutate,
        updateGradeLevel: updateMutation.mutate,
        deleteGradeLevel: deleteMutation.mutate,
        isCreating: createMutation.isPending,
        isUpdating: updateMutation.isPending,
        isDeleting: deleteMutation.isPending,
    };
}
