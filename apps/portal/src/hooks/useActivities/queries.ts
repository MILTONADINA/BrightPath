/**
 * Activities - queries
 */

import { useQuery } from '@tanstack/react-query';
import { backendApi } from '@/lib/backend-api';
import { useAuth } from '@/contexts/AuthContext';
import { prodConsole } from '@/lib/production-logger';
import type { Activity, ApiError, Participant } from './types';

export const useActivities = (type?: string) => {
    const { profile } = useAuth();

    return useQuery({
        queryKey: ['extra-curricular-activities', profile?.tenant_id, type],
        queryFn: async (): Promise<Activity[]> => {
            if (!profile?.tenant_id) {
                return [];
            }

            try {
                const params = new URLSearchParams();
                if (type) params.append('category', type);

                // /activities is paginated ({ data, meta }); backendApi only
                // unwraps the outer {success,data} envelope, so tolerate both a
                // flat array and the inner pagination object.
                const response = await backendApi.get<
                  Activity[] | { data: Activity[] }
                >(`/activities?${params.toString()}`);
                const body = response.data as Activity[] | { data?: Activity[] };
                return Array.isArray(body) ? body : (body?.data ?? []);
            } catch (error) {
                prodConsole.error('Failed to fetch activities:', error);
                throw error;
            }
        },
        enabled: !!profile?.tenant_id,
    });
};

export const useActivity = (id: string) => {
    const { profile } = useAuth();

    return useQuery({
        queryKey: ['extra-curricular-activity', id, profile?.tenant_id],
        queryFn: async (): Promise<Activity | null> => {
            if (!profile?.tenant_id || !id) {
                return null;
            }

            try {
                const response = await backendApi.get<Activity>(`/activities/${id}`);
                return response.data;
            } catch (error: unknown) {
                const apiError = error as ApiError;
                if (apiError.response?.status === 404) {
                    return null;
                }
                prodConsole.error('Failed to fetch activity:', error);
                throw error;
            }
        },
        enabled: !!id && !!profile?.tenant_id,
    });
};

export const useActivityParticipation = (activityId?: string) => {
    const { profile } = useAuth();

    return useQuery<Participant[]>({
        queryKey: ['activity-participation', activityId, profile?.tenant_id],
        queryFn: async () => {
            if (!profile?.tenant_id || !activityId) return [];

            try {
                // Participation reads live at GET /activities/participation/list
                // (ParticipationQueryDto: optional activityId query param). There
                // is no /activities/:id/participants route. findParticipation
                // returns a flat array; backendApi unwraps the {success,data}
                // envelope, but tolerate the inner {data} shape too like
                // useActivities does.
                const response = await backendApi.get<
                  Participant[] | { data: Participant[] }
                >('/activities/participation/list', { params: { activityId } });
                const body = response.data as Participant[] | { data?: Participant[] };
                return Array.isArray(body) ? body : (body?.data ?? []);
            } catch (error) {
                prodConsole.error('Failed to fetch activity participation:', error);
                throw error;
            }
        },
        enabled: !!activityId && !!profile?.tenant_id,
    });
};
