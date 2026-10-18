/**
 * Owner - principal assignments and invitations
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import { requirePermission } from '@/lib/authorization/checkPermissions';
import { logAuditEvent } from '@/lib/audit/auditLogger';
import {
    fetchSchoolsWithPrincipals,
    fetchAvailablePrincipals,
    assignPrincipal,
    invitePrincipal,
    type SchoolWithPrincipal,
    type AvailablePrincipal,
} from '@/lib/api/owner';

export type { SchoolWithPrincipal, AvailablePrincipal };

export function useSchoolsWithPrincipals(organizationId: string | undefined) {
    return useQuery({
        queryKey: ['owner-schools-for-principals', organizationId],
        queryFn: () => fetchSchoolsWithPrincipals(organizationId!),
        enabled: !!organizationId,
        staleTime: 1000 * 60 * 5,
    });
}

export function useAvailablePrincipals(organizationId: string | undefined) {
    return useQuery({
        queryKey: ['available-principals', organizationId],
        queryFn: () => fetchAvailablePrincipals(organizationId!),
        enabled: !!organizationId,
        staleTime: 1000 * 60 * 5,
    });
}

export function useAssignPrincipal() {
    const queryClient = useQueryClient();
    const { profile } = useAuth();
    return useMutation({
        mutationFn: async ({ schoolId, userId }: { schoolId: string; userId: string }) => {
            if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
            await requirePermission(profile.id, "update", "school");
            const result = await assignPrincipal(schoolId, userId);
             await logAuditEvent({
                userId: profile.id,
                tenantId: profile.tenant_id,
                action: "school.assign_principal",
                entityType: "school",
                entityId: schoolId,
                details: { principalId: userId }
            });
            return result;
        },
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: ['owner-schools-for-principals'] });
            await queryClient.invalidateQueries({ queryKey: ['owner-schools'] });
            toast.success("Principal assigned successfully");
        },
        onError: (error) => toast.error(`Failed to assign principal: ${error.message}`),
    });
}

export function useInvitePrincipal() {
    const queryClient = useQueryClient();
    const { profile } = useAuth();

    return useMutation({
        mutationFn: async ({ schoolId, email, name, invitedBy }: {
            schoolId: string;
            email: string;
            name: string;
            invitedBy: string | null;
        }) => {
             if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
             await requirePermission(profile.id, "create", "invitation");
             const result = await invitePrincipal(schoolId, email, name, invitedBy);

             await logAuditEvent({
                userId: profile.id,
                tenantId: profile.tenant_id,
                action: "principal.invited",
                entityType: "invitation",
                entityId: schoolId,
                details: { email, name }
            });
            return result;
        },
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: ['user-invitations'] });
            toast.success("Principal invited successfully");
        },
        onError: (error) => toast.error(`Failed to invite: ${error.message}`),
    });
}
