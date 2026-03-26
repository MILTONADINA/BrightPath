/**
 * Owner Hooks
 * React Query hooks for owner/network pages
 */

import { useQuery } from '@tanstack/react-query';
import {
    fetchOwnerOrganization,
    fetchOrganizationSchools,
    fetchSchoolComparison,
    fetchAggregatedReport,
    fetchSharedResources,
    type OwnerOrganization,
    type OrganizationSchool,
    type SchoolComparisonData,
    type AggregatedReportData,
    type SharedResourceData,
} from '@/lib/api/owner';

export type {
    OwnerOrganization,
    OrganizationSchool,
    SchoolComparisonData,
    AggregatedReportData,
    SharedResourceData,
};
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import { requirePermission } from '@/lib/authorization/checkPermissions';
import { logAuditEvent } from '@/lib/audit/auditLogger';

// ============================================================================
// OWNER ORGANIZATION
// ============================================================================

export function useOwnerOrganization(userId: string | undefined) {
    return useQuery({
        queryKey: ['owner-organization', userId],
        queryFn: () => fetchOwnerOrganization(userId!),
        enabled: !!userId,
        staleTime: 1000 * 60 * 5,
    });
}

export function useOrganizationSchools(organizationId: string | undefined) {
    return useQuery({
        queryKey: ['organization-schools', organizationId],
        queryFn: () => fetchOrganizationSchools(organizationId!),
        enabled: !!organizationId,
        staleTime: 1000 * 60 * 5,
    });
}

// ============================================================================
// NETWORK ANALYTICS - School Comparison
// ============================================================================

export function useSchoolComparison(
    schools: OrganizationSchool[] | undefined,
    dateRange: { start: string; end: string } | undefined,
    organizationId: string | undefined
) {
    return useQuery({
        queryKey: ['school-comparison', organizationId, dateRange],
        queryFn: () => fetchSchoolComparison(schools!, dateRange!),
        enabled: !!organizationId && !!schools && schools.length > 0 && !!dateRange,
    });
}

// ============================================================================
// NETWORK ANALYTICS - Aggregated Report
// ============================================================================

export function useAggregatedReport(
    schools: OrganizationSchool[] | undefined,
    dateRange: { start: string; end: string } | undefined,
    organizationId: string | undefined
) {
    return useQuery({
        queryKey: ['aggregated-report', organizationId, dateRange],
        queryFn: () => fetchAggregatedReport(schools!, dateRange!),
        enabled: !!organizationId && !!schools && schools.length > 0 && !!dateRange,
    });
}

// ============================================================================
// NETWORK ANALYTICS - Shared Resources
// ============================================================================

export function useSharedResources(
    schools: OrganizationSchool[] | undefined,
    organizationId: string | undefined
) {
    const schoolIds = schools?.map(s => s.id) || [];
    return useQuery({
        queryKey: ['shared-resources', organizationId],
        queryFn: () => fetchSharedResources(schoolIds),
        enabled: !!organizationId && !!schools && schools.length > 0,
    });
}

// ============================================================================
// ASSIGN PRINCIPALS PAGE - Hooks
// ============================================================================

import {
    fetchSchoolsWithPrincipals,
    fetchAvailablePrincipals,
    assignPrincipal,
    invitePrincipal,
    type SchoolWithPrincipal,
    type AvailablePrincipal,
} from '@/lib/api/owner';
import { useMutation, useQueryClient } from '@tanstack/react-query';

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
            await requirePermission(profile.id, "update", "school"); // Assigning principal is updating school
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
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['owner-schools-for-principals'] });
            queryClient.invalidateQueries({ queryKey: ['owner-schools'] });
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
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['user-invitations'] });
            toast.success("Principal invited successfully");
        },
        onError: (error) => toast.error(`Failed to invite: ${error.message}`),
    });
}

// ============================================================================
// OWNER DASHBOARD PAGE - Hooks
// ============================================================================

import {
    fetchOwnerOrgViaRoles,
    fetchNetworkStats,
    fetchNetworkSubscription,
    fetchSchoolsListWithStats,
    fetchNetworkMetrics,
    type OwnerOrgViaRoles,
    type NetworkStats,
    type NetworkSubscription,
    type SchoolWithStats,
    type NetworkMetrics,
} from '@/lib/api/owner';

export type { OwnerOrgViaRoles, NetworkStats, NetworkSubscription, SchoolWithStats, NetworkMetrics };

export function useOwnerOrgViaRoles(userId: string | undefined) {
    return useQuery({
        queryKey: ['owner-organization', userId],
        queryFn: () => fetchOwnerOrgViaRoles(userId!),
        enabled: !!userId,
    });
}

export function useNetworkStats(organizationId: string | undefined) {
    return useQuery({
        queryKey: ['network-stats', organizationId],
        queryFn: () => fetchNetworkStats(organizationId!),
        enabled: !!organizationId,
    });
}

export function useNetworkSubscription(organizationId: string | undefined) {
    return useQuery({
        queryKey: ['network-subscription', organizationId],
        queryFn: () => fetchNetworkSubscription(organizationId!),
        enabled: !!organizationId,
    });
}

export function useSchoolsListWithStats(organizationId: string | undefined, searchQuery?: string) {
    return useQuery({
        queryKey: ['owner-schools', organizationId, searchQuery],
        queryFn: () => fetchSchoolsListWithStats(organizationId!, searchQuery),
        enabled: !!organizationId,
    });
}

export function useNetworkMetrics(organizationId: string | undefined) {
    return useQuery({
        queryKey: ['network-metrics', organizationId],
        queryFn: () => fetchNetworkMetrics(organizationId!),
        enabled: !!organizationId,
    });
}

// ============================================================================
// SCHOOLS DIRECTORY PAGE - Hooks
// ============================================================================

import {
    fetchSchoolsDirectoryList,
    createSchool,
    updateSchool,
    suspendSchool,
    type SchoolDirectoryItem,
    type SchoolFormData,
} from '@/lib/api/owner';

export type { SchoolDirectoryItem, SchoolFormData };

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
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['owner-schools'] });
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
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['owner-schools'] });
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
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['owner-schools'] });
            toast.success("School status updated");
        },
        onError: (error) => toast.error(`Failed to update status: ${error.message}`),
    });
}

// ============================================================================
// NETWORK DASHBOARD PAGE - Hooks
// ============================================================================

import {
    fetchNetworkDashboardStats,
    type NetworkDashboardStats,
} from '@/lib/api/owner';

export type { NetworkDashboardStats };

export function useNetworkDashboardStats() {
    return useQuery({
        queryKey: ['owner-stats'],
        queryFn: () => fetchNetworkDashboardStats(),
        retry: 1,
        staleTime: 30000,
    });
}

// ============================================================================
// NETWORK INSTITUTIONS PAGE - Hooks
// ============================================================================

import {
    fetchOwnerInstitutions,
    createInstitution,
    type TenantWithSchools,
    type CreateInstitutionData,
} from '@/lib/api/owner';

export type { TenantWithSchools, CreateInstitutionData };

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
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['owner-institutions'] });
             toast.success("Institution created");
        },
        onError: (error) => toast.error(`Failed to create institution: ${error.message}`),
    });
}
