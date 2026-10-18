/**
 * Owner - schools directory and institutions
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import { requirePermission } from '@/lib/authorization/checkPermissions';
import { logAuditEvent } from '@/lib/audit/auditLogger';
import {
    fetchSchoolsDirectoryList,
    createSchool,
    updateSchool,
    suspendSchool,
    fetchOwnerInstitutions,
    createInstitution,
    type SchoolDirectoryItem,
    type SchoolFormData,
    type TenantWithSchools,
    type CreateInstitutionData,
} from '@/lib/api/owner';

export type { SchoolDirectoryItem, SchoolFormData, TenantWithSchools, CreateInstitutionData };

export function useSchoolsDirectoryList(organizationId: string | undefined, searchQuery?: string) {
    return useQuery({
        queryKey: ['owner-schools', organizationId, searchQuery],
        queryFn: () => fetchSchoolsDirectoryList(organizationId!, searchQuery),
        enabled: !!organizationId,
    });
}

export function useCreateSchool() {
    const queryClient = useQueryClient();
    const { profile } = useAuth();

    return useMutation({
        mutationFn: async ({ organizationId, data }: { organizationId: string; data: SchoolFormData }) => {
            if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
            await requirePermission(profile.id, "create", "school");
            const result = await createSchool(organizationId, data);

             await logAuditEvent({
                userId: profile.id,
                tenantId: profile.tenant_id,
                action: "school.created",
                entityType: "school",
                entityId: result?.id,
                details: { name: data.name }
            });
            return result;
        },
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: ['owner-schools'] });
            toast.success("School created successfully");
        },
        onError: (error) => toast.error(`Failed to create school: ${error.message}`),
    });
}

export function useUpdateSchool() {
    const queryClient = useQueryClient();
    const { profile } = useAuth();

    return useMutation({
        mutationFn: async ({ schoolId, data }: { schoolId: string; data: Partial<SchoolFormData> }) => {
            if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
            await requirePermission(profile.id, "update", "school");
            const result = await updateSchool(schoolId, data);
             await logAuditEvent({
                userId: profile.id,
                tenantId: profile.tenant_id,
                action: "school.updated",
                entityType: "school",
                entityId: schoolId,
                details: { changes: Object.keys(data) }
            });
            return result;
        },
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: ['owner-schools'] });
            toast.success("School updated successfully");
        },
        onError: (error) => toast.error(`Failed to update school: ${error.message}`),
    });
}

export function useSuspendSchool() {
    const queryClient = useQueryClient();
    const { profile } = useAuth();

    return useMutation({
        mutationFn: async ({ schoolId, suspend }: { schoolId: string; suspend: boolean }) => {
            if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
            await requirePermission(profile.id, "update", "school");
            const result = await suspendSchool(schoolId, suspend);
             await logAuditEvent({
                userId: profile.id,
                tenantId: profile.tenant_id,
                action: suspend ? "school.suspended" : "school.activated",
                entityType: "school",
                entityId: schoolId,
                details: { suspend }
            });
            return result;
        },
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: ['owner-schools'] });
            toast.success("School status updated");
        },
        onError: (error) => toast.error(`Failed to update status: ${error.message}`),
    });
}

export function useOwnerInstitutions() {
    return useQuery({
        queryKey: ['owner-institutions'],
        queryFn: () => fetchOwnerInstitutions(),
    });
}

export function useCreateInstitution() {
    const queryClient = useQueryClient();
    const { profile } = useAuth();

    return useMutation({
        mutationFn: async (data: CreateInstitutionData) => {
            if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
            await requirePermission(profile.id, "create", "tenant");
            await createInstitution(data);

             await logAuditEvent({
                userId: profile.id,
                tenantId: profile.tenant_id,
                action: "institution.created",
                entityType: "tenant",
                entityId: "new",
                details: { name: data.name }
            });
        },
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: ['owner-institutions'] });
             toast.success("Institution created");
        },
        onError: (error) => toast.error(`Failed to create institution: ${error.message}`),
    });
}
