/**
 * Principal Hooks
 * React Query hooks for principal pages
 */

import { useQuery } from '@tanstack/react-query';
import {
    fetchPendingApprovals,
    fetchRecentCommunications,
    fetchUpcomingEvents,
    fetchSystemAlerts,
    fetchOverdueFees,
    type PendingApprovals,
    type RecentCommunication,
    type UpcomingEvent,
    type SystemAlert,
    type OverdueFees,
} from '@/lib/api/principal';

export type {
    PendingApprovals,
    RecentCommunication,
    UpcomingEvent,
    SystemAlert,
    OverdueFees,
};

// ============================================================================
// PRINCIPAL DASHBOARD - Hooks
// ============================================================================

export function usePendingApprovals(schoolId: string | undefined) {
    return useQuery({
        queryKey: ['pending-approvals', schoolId],
        queryFn: () => fetchPendingApprovals(schoolId!),
        enabled: !!schoolId,
    });
}

export function useRecentCommunications(tenantId: string | undefined) {
    return useQuery({
        queryKey: ['recent-communications', tenantId],
        queryFn: () => fetchRecentCommunications(tenantId!),
        enabled: !!tenantId,
    });
}

export function useUpcomingEvents(schoolId: string | undefined) {
    return useQuery({
        queryKey: ['upcoming-events', schoolId],
        queryFn: () => fetchUpcomingEvents(schoolId!),
        enabled: !!schoolId,
    });
}

export function useSystemAlerts(tenantId: string | undefined) {
    return useQuery({
        queryKey: ['system-alerts', tenantId],
        queryFn: () => fetchSystemAlerts(tenantId!),
        enabled: !!tenantId,
    });
}

export function useOverdueFees(tenantId: string | undefined) {
    return useQuery({
        queryKey: ['overdue-fees', tenantId],
        queryFn: () => fetchOverdueFees(tenantId!),
        enabled: !!tenantId,
    });
}
