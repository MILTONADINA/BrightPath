/**
 * Activities - participation and sessions
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { backendApi } from '@/lib/backend-api';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import { prodConsole } from '@/lib/production-logger';
import { requirePermission } from '@/lib/authorization/checkPermissions';
import { logAuditEvent } from '@/lib/audit/auditLogger';
import { fetchAllRows } from '@/lib/api/pagination';
import { runKeyedActivityMutation } from '@/lib/api/activities/idempotency';
import { sortSessionsByDate } from '@/lib/api/activities/session-order';
import type { SessionData } from './types';

export const useEnrollStudent = () => {
    const queryClient = useQueryClient();
    const { profile } = useAuth();

    return useMutation({
        mutationFn: async ({
            activityId,
            studentId,
            role
        }: {
            activityId: string;
            studentId: string;
            role?: string;
        }) => {
            if (!profile?.id || !profile?.tenant_id) throw new Error('Not authenticated');

            await requirePermission(profile.id, "create", "activity_participation");

            const response = await backendApi.post(`/activities/${activityId}/enroll`, {
                studentId,
                role,
            });

            await logAuditEvent({
                userId: profile.id,
                tenantId: profile.tenant_id,
                action: "activity.student_enrolled",
                entityType: "activity_participation",
                entityId: response.data?.id,
                details: { activityId, studentId },
            });

            return response.data;
        },
        onSuccess: () => {
            void queryClient.invalidateQueries({ queryKey: ['extra-curricular-activities'] });
            void queryClient.invalidateQueries({ queryKey: ['activity-participation'] });
            toast.success('Student enrolled successfully');
        },
        onError: (error: Error) => {
            toast.error(`Failed to enroll student: ${error.message}`);
        },
    });
};

export const useUnenrollStudent = () => {
    const queryClient = useQueryClient();
    const { profile } = useAuth();

    return useMutation({
        mutationFn: async (participationId: string) => {
            if (!profile?.id || !profile?.tenant_id) throw new Error('Not authenticated');

            await requirePermission(profile.id, "delete", "activity_participation", participationId);

            await backendApi.delete(`/activities/participation/${participationId}`);

            await logAuditEvent({
                userId: profile.id,
                tenantId: profile.tenant_id,
                action: "activity.student_unenrolled",
                entityType: "activity_participation",
                entityId: participationId,
                details: { unenrolled: true },
            });

            return { participationId };
        },
        onSuccess: () => {
            void queryClient.invalidateQueries({ queryKey: ['extra-curricular-activities'] });
            void queryClient.invalidateQueries({ queryKey: ['activity-participation'] });
            toast.success('Student unenrolled successfully');
        },
        onError: (error: Error) => {
            toast.error(`Failed to unenroll student: ${error.message}`);
        },
    });
};

export const useActivitySessions = (activityId?: string, upcoming?: boolean) => {
    const { profile } = useAuth();

    return useQuery({
        queryKey: ['activity-sessions', activityId, upcoming, profile?.tenant_id],
        queryFn: async () => {
            if (!profile?.tenant_id) return [];

            try {
                return sortSessionsByDate(await fetchAllRows<{ session_date: string }>(
                    (after) => backendApi.get('/activities/sessions/list', {
                        params: {
                            ...(activityId ? { activityId } : {}),
                            ...(upcoming ? { upcoming: 'true' } : {}),
                            limit: 100,
                            ...(after ? { after } : {}),
                        },
                    }),
                    { resource: 'Activity sessions', maxRows: 10_000 },
                ));
            } catch (error) {
                prodConsole.error('Failed to fetch activity sessions:', error);
                throw error;
            }
        },
        enabled: !!profile?.tenant_id,
    });
};

export const useCreateSession = () => {
    const queryClient = useQueryClient();
    const { profile } = useAuth();

    return useMutation({
        mutationFn: async ({
            activityId,
            sessionData
        }: {
            activityId: string;
            sessionData: SessionData;
        }) => {
            if (!profile?.id || !profile?.tenant_id) throw new Error('Not authenticated');

            await requirePermission(profile.id, "create", "activity_sessions");

            const route = `/activities/${activityId}/sessions`;
            const response = await runKeyedActivityMutation(route, sessionData, (config) => backendApi.post(route, sessionData, config));

            await logAuditEvent({
                userId: profile.id,
                tenantId: profile.tenant_id,
                action: "activity.session_created",
                entityType: "activity_session",
                entityId: response.data?.id,
                details: { activityId, date: sessionData.session_date },
            });

            return response.data;
        },
        onSuccess: () => {
            void queryClient.invalidateQueries({ queryKey: ['activity-sessions'] });
            toast.success('Session created successfully');
        },
        onError: (error: Error) => {
            toast.error(`Failed to create session: ${error.message}`);
        },
    });
};

// Alias exports for backward compatibility
export const useEnrollInActivity = useEnrollStudent;
export const useUnenrollFromActivity = useUnenrollStudent;
