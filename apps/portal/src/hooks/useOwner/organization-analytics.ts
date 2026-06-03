/**
 * Owner - organization and network analytics queries
 */

import { useQuery } from '@tanstack/react-query';
import {
    fetchOwnerOrganization,
    fetchOrganizationSchools,
    fetchSchoolComparison,
    fetchAggregatedReport,
    fetchSharedResources,
    fetchOwnerOrgViaRoles,
    fetchNetworkStats,
    fetchNetworkSubscription,
    fetchSchoolsListWithStats,
    fetchNetworkMetrics,
    fetchNetworkDashboardStats,
    type OwnerOrganization,
    type OrganizationSchool,
    type SchoolComparisonData,
    type AggregatedReportData,
    type SharedResourceData,
    type OwnerOrgViaRoles,
    type NetworkStats,
    type NetworkSubscription,
    type SchoolWithStats,
    type NetworkMetrics,
    type NetworkDashboardStats,
} from '@/lib/api/owner';

export type {
    OwnerOrganization,
    OrganizationSchool,
    SchoolComparisonData,
    AggregatedReportData,
    SharedResourceData,
    OwnerOrgViaRoles,
    NetworkStats,
    NetworkSubscription,
    SchoolWithStats,
    NetworkMetrics,
    NetworkDashboardStats,
};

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

export function useNetworkDashboardStats() {
    return useQuery({
        queryKey: ['owner-stats'],
        queryFn: () => fetchNetworkDashboardStats(),
        retry: 1,
        staleTime: 30000,
    });
}
