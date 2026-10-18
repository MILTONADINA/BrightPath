/**
 * Preprimary/ECD Hooks
 *
 * React Query hooks for early childhood development
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import {
    fetchEcdChildren,
    fetchDevelopmentalMilestones,
    fetchChildMilestoneProgress,
    recordMilestoneProgress,
} from '@/lib/api/preprimary';
import { requirePermission } from '@/lib/authorization/checkPermissions';
import { logAuditEvent } from '@/lib/audit/auditLogger';

// ============================================================================
// DEVELOPMENTAL MILESTONES HOOKS
// ============================================================================

export function useECDChildren() {
    const { profile } = useAuth();

    return useQuery({
        queryKey: ['ecd-children', profile?.tenant_id],
        queryFn: () => {
            if (!profile?.tenant_id) throw new Error('No tenant');
            return fetchEcdChildren(profile.tenant_id);
        },
        enabled: !!profile?.tenant_id,
        staleTime: 1000 * 60 * 5,
    });
}

export function useDevelopmentalMilestones() {
    const { profile } = useAuth();

    return useQuery({
        queryKey: ['ecd-milestones', profile?.tenant_id],
        queryFn: () => {
            if (!profile?.tenant_id) throw new Error('No tenant');
            return fetchDevelopmentalMilestones(profile.tenant_id);
        },
        enabled: !!profile?.tenant_id,
        staleTime: 1000 * 60 * 5,
    });
}

export function useChildMilestoneProgress(studentId: string | undefined) {
    return useQuery({
        queryKey: ['ecd-child-progress', studentId],
        queryFn: () => {
            if (!studentId) return [];
            return fetchChildMilestoneProgress(studentId);
        },
        enabled: !!studentId,
        staleTime: 1000 * 60 * 5,
    });
}

export function useRecordMilestoneProgress() {
    const { profile, user } = useAuth();
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (params: {
            studentId: string;
            milestoneId: string;
            status: string;
            notes: string;
        }) => {
            if (!profile?.tenant_id || !user?.id) {
                throw new Error('Not authenticated');
            }
            await requirePermission(profile.id, "create", "milestone_progress");

            await recordMilestoneProgress({
                tenantId: profile.tenant_id,
                studentId: params.studentId,
                milestoneId: params.milestoneId,
                status: params.status,
                notes: params.notes,
                assessedBy: user.id,
            });

            await logAuditEvent({
                userId: profile.id,
                tenantId: profile.tenant_id,
                action: "ecd.milestone_recorded",
                entityType: "milestone_progress",
                entityId: params.milestoneId,
                details: { status: params.status, studentId: params.studentId }
            });
        },
        onSuccess: async () => {
            toast.success('Milestone progress recorded!');
            await queryClient.invalidateQueries({ queryKey: ['ecd-child-progress'] });
        },
        onError: () => {
            toast.error('Failed to record progress');
        },
    });
}

import { fetchDailyReportStats } from '@/lib/api/preprimary';

export function useDailyReportStats(tenantId: string | undefined, date: string) {
    return useQuery({
        queryKey: ['ecd-report-stats', tenantId, date],
        queryFn: () => fetchDailyReportStats(tenantId!, date),
        // INV-TIME-001: an empty date means tenant config has not resolved; do
        // not populate/cache a report under a guessed browser/default day.
        enabled: !!tenantId && !!date,
    });
}

// ============================================================================
// ECD ATTENDANCE HOOKS
// ============================================================================

import { fetchECDAttendanceToday, fetchECDSchedule } from '@/lib/api/preprimary';

export function useECDAttendanceToday(date: string) {
    return useQuery({
        queryKey: ['ecd-attendance-today', date],
        queryFn: () => fetchECDAttendanceToday(date),
        enabled: !!date,
        staleTime: 1000 * 60 * 2, // 2 minutes
    });
}

// ============================================================================
// ECD SCHEDULE HOOKS
// ============================================================================

export function useECDSchedule(date: string) {
    return useQuery({
        queryKey: ['ecd-schedule', date],
        queryFn: () => fetchECDSchedule(date),
        enabled: !!date,
        staleTime: 1000 * 60 * 5, // 5 minutes
    });
}
