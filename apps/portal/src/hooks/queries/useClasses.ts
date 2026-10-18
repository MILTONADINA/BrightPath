/**
 * React Query Hooks for Class Management
 * Uses lib/api/classes.ts abstraction
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import * as classesApi from '@/lib/api/classes';
import { useAuth } from '@/contexts/AuthContext';
import { requirePermission } from '@/lib/authorization/checkPermissions';
import { logAuditEvent } from '@/lib/audit/auditLogger';

export type {
    Class,
    GradeLevel,
    CreateClassInput,
} from '@/lib/api/classes';

// ============================================
// Queries
// ============================================

export function useClasses(academicYearId?: string) {
    return useQuery({
        queryKey: ['classes', academicYearId],
        queryFn: () => classesApi.fetchClasses(academicYearId),
    });
}

export function useClass(id: string) {
    return useQuery({
        queryKey: ['classes', id],
        queryFn: () => classesApi.fetchClassById(id),
        enabled: !!id,
    });
}

export function useGradeLevels() {
    return useQuery({
        queryKey: ['grade-levels'],
        queryFn: classesApi.fetchGradeLevels,
    });
}

export function useClassStudentCount(classId: string) {
    return useQuery({
        queryKey: ['classes', classId, 'student-count'],
        queryFn: () => classesApi.getClassStudentCount(classId),
        enabled: !!classId,
    });
}

// ============================================
// Mutations
// ============================================

export function useCreateClass() {
    const queryClient = useQueryClient();
    const { profile } = useAuth();

    return useMutation({
        mutationFn: async (input: classesApi.CreateClassInput) => {
            if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

            await requirePermission(profile.id, "create", "classes");

            const result = await classesApi.createClass(input);

            await logAuditEvent({
                userId: profile.id,
                tenantId: profile.tenant_id,
                action: "class.created",
                entityType: "class",
                entityId: result?.id,
                details: { name: input.name },
            });

            return result;
        },
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: ['classes'] });
            toast.success('Class created successfully');
        },
        onError: (error: Error) => {
            toast.error(error.message || 'Failed to create class');
        },
    });
}

export function useUpdateClass() {
    const queryClient = useQueryClient();
    const { profile } = useAuth();

    return useMutation({
        mutationFn: async ({ id, data }: { id: string; data: Partial<classesApi.CreateClassInput> }) => {
            if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

            await requirePermission(profile.id, "update", "classes", id);

            const result = await classesApi.updateClass(id, data);

            await logAuditEvent({
                userId: profile.id,
                tenantId: profile.tenant_id,
                action: "class.updated",
                entityType: "class",
                entityId: id,
                details: { updates: Object.keys(data) },
            });

            return result;
        },
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: ['classes'] });
            toast.success('Class updated successfully');
        },
        onError: (error: Error) => {
            toast.error(error.message || 'Failed to update class');
        },
    });
}

export function useDeleteClass() {
    const queryClient = useQueryClient();
    const { profile } = useAuth();

    return useMutation({
        mutationFn: async (id: string) => {
            if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

            await requirePermission(profile.id, "delete", "classes", id);

            const result = await classesApi.deleteClass(id);

            await logAuditEvent({
                userId: profile.id,
                tenantId: profile.tenant_id,
                action: "class.deleted",
                entityType: "class",
                entityId: id,
                details: { deleted: true },
            });

            return result;
        },
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: ['classes'] });
            toast.success('Class deleted successfully');
        },
        onError: (error: Error) => {
            toast.error(error.message || 'Failed to delete class');
        },
    });
}
