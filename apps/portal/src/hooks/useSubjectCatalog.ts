/**
 * Subject Catalog Hooks
 * Managing institution-level subject definitions
 * Uses the existing 'subjects' table
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import * as subjectsApi from '@/lib/api/subjects';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import { requirePermission } from '@/lib/authorization/checkPermissions';
import { logAuditEvent } from '@/lib/audit/auditLogger';

// Re-export types from API
export type { Subject, SubjectWithUI, SubjectPage, OptionGroup, CreateSubjectInput, CreateSubjectUIInput } from '@/lib/api/subjects';

// ============ SUBJECTS ============

export const useSubjects = () => {
    const { profile } = useAuth();

    return useQuery({
        queryKey: ['subjects', profile?.tenant_id],
        queryFn: async () => {
            if (!profile?.tenant_id) return [];
            return subjectsApi.fetchSubjects(profile.tenant_id);
        },
        enabled: !!profile?.tenant_id,
    });
};

export const useSubjectsPage = (page: number, category?: string) => {
    const { profile } = useAuth();
    return useQuery({
        queryKey: ['subjects-page', profile?.tenant_id, page, category],
        queryFn: () => subjectsApi.fetchSubjectsPage(page, category),
        enabled: !!profile?.tenant_id,
    });
};

export const useCreateSubject = () => {
    const queryClient = useQueryClient();
    const { profile } = useAuth();

    return useMutation({
        mutationFn: async (input: subjectsApi.CreateSubjectUIInput) => {
            if (!profile?.id || !profile?.tenant_id) throw new Error('Not authenticated');

            await requirePermission(profile.id, "create", "subjects");

            const result = await subjectsApi.createSubject(input, profile.tenant_id);

            await logAuditEvent({
                userId: profile.id,
                tenantId: profile.tenant_id,
                action: "subject.created",
                entityType: "subject",
                entityId: result?.id,
                details: { name: input.name, code: input.subject_code },
            });

            return result;
        },
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: ['subjects'] });
            toast.success('Subject created successfully');
        },
        onError: (error: Error) => {
            toast.error(`Failed to create subject: ${error.message}`);
        },
    });
};

export const useUpdateSubject = () => {
    const queryClient = useQueryClient();
    const { profile } = useAuth();

    return useMutation({
        mutationFn: async ({ id, data }: { id: string; data: Partial<subjectsApi.CreateSubjectUIInput> }) => {
            if (!profile?.id || !profile?.tenant_id) throw new Error('Not authenticated');

            await requirePermission(profile.id, "update", "subjects", id);

            const result = await subjectsApi.updateSubject(id, data);

            await logAuditEvent({
                userId: profile.id,
                tenantId: profile.tenant_id,
                action: "subject.updated",
                entityType: "subject",
                entityId: id,
                details: { updates: Object.keys(data) },
            });

            return result;
        },
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: ['subjects'] });
            toast.success('Subject updated successfully');
        },
        onError: (error: Error) => {
            toast.error(`Failed to update subject: ${error.message}`);
        },
    });
};

export const useDeleteSubject = () => {
    const queryClient = useQueryClient();
    const { profile } = useAuth();

    return useMutation({
        mutationFn: async (id: string) => {
            if (!profile?.id || !profile?.tenant_id) throw new Error('Not authenticated');

            await requirePermission(profile.id, "delete", "subjects", id);

            const result = await subjectsApi.deleteSubject(id);

            await logAuditEvent({
                userId: profile.id,
                tenantId: profile.tenant_id,
                action: "subject.deleted",
                entityType: "subject",
                entityId: id,
                details: { deleted: true },
            });

            return result;
        },
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: ['subjects'] });
            toast.success('Subject deleted successfully');
        },
        onError: (error: Error) => {
            toast.error(`Failed to delete subject: ${error.message}`);
        },
    });
};

// ============ OPTION GROUPS (Categories) ============
// Since the subjects table uses a 'category' column, we aggregate by category

export const useOptionGroups = () => {
    const { profile } = useAuth();

    return useQuery({
        queryKey: ['subject-categories', profile?.tenant_id],
        queryFn: async () => {
            if (!profile?.tenant_id) return [];
            return subjectsApi.fetchOptionGroups(profile.tenant_id);
        },
        enabled: !!profile?.tenant_id,
    });
};

// These mutations are simplified since categories are stored in subjects table
export const useCreateOptionGroup = () => {
    return useMutation({
        mutationFn: async () => {
            // No-op - categories are managed via subject creation
            return null;
        },
        onSuccess: () => {
            toast.success('Categories are managed via subject creation');
        },
    });
};

export const useUpdateOptionGroup = () => {
    return useMutation({
        mutationFn: async () => {
            // No-op
            return null;
        },
    });
};

export const useDeleteOptionGroup = () => {
    return useMutation({
        mutationFn: async () => {
            // No-op
            return null;
        },
    });
};
