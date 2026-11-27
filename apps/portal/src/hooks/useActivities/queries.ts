/**
 * Activities - queries
 */

import { useQuery } from '@tanstack/react-query';
import { backendApi } from '@/lib/backend-api';
import { useAuth } from '@/contexts/AuthContext';
import { prodConsole } from '@/lib/production-logger';
import { fetchAllNumberedRows } from '@/lib/api/pagination';
import type {
    Activity,
    ActivityListFilters,
    ActivityPage,
    ApiError,
    ParticipantPage,
    ParticipationListFilters,
} from './types';

const emptyActivityPage = (page: number, limit: number): ActivityPage => ({
    data: [],
    meta: { total: 0, page, limit, hasMore: false },
});

export const useActivities = (filters: ActivityListFilters = {}) => {
    const { profile } = useAuth();
    const page = filters.page ?? 1;
    const limit = filters.limit ?? 25;

    return useQuery({
        queryKey: ['extra-curricular-activities', profile?.tenant_id, filters],
        queryFn: async (): Promise<ActivityPage> => {
            if (!profile?.tenant_id) {
                return emptyActivityPage(page, limit);
            }

            try {
                const response = await backendApi.get<ActivityPage>('/activities', {
                    params: { ...filters, page, limit },
                });
                if (!Array.isArray(response.data?.data) || !response.data?.meta) {
                    throw new Error('Activities endpoint omitted its pagination contract');
                }
                return response.data;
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

async function fetchParticipationPage(
    activityId: string,
    filters: ParticipationListFilters,
): Promise<{ data: ParticipantPage }> {
    return backendApi.get<ParticipantPage>('/activities/participation/list', {
        params: {
            activityId,
            page: filters.page ?? 1,
            limit: filters.limit ?? 25,
            ...(filters.status ? { status: filters.status } : {}),
            ...(filters.search?.trim() ? { search: filters.search.trim() } : {}),
        },
    });
}

export const useActivityParticipation = (
    activityId?: string,
    filters: ParticipationListFilters = {},
) => {
    const { profile } = useAuth();

    return useQuery<ParticipantPage>({
        queryKey: ['activity-participation', activityId, profile?.tenant_id, filters],
        queryFn: async () => {
            const page = filters.page ?? 1;
            const limit = filters.limit ?? 25;
            if (!profile?.tenant_id || !activityId) {
                return { data: [], meta: { total: 0, page, limit, hasMore: false } };
            }

            try {
                const response = await fetchParticipationPage(activityId, filters);
                if (!Array.isArray(response.data?.data) || !response.data?.meta) {
                    throw new Error('Participation endpoint omitted its pagination contract');
                }
                return response.data;
            } catch (error) {
                prodConsole.error('Failed to fetch activity participation:', error);
                throw error;
            }
        },
        enabled: !!activityId && !!profile?.tenant_id,
    });
};

export const useCompleteActivityParticipation = (activityId?: string) => {
    const { profile } = useAuth();
    return useQuery({
        queryKey: ['activity-participation-complete', activityId, profile?.tenant_id],
        queryFn: async () => {
            if (!profile?.tenant_id || !activityId) return [];
            return fetchAllNumberedRows(
                (page) => fetchParticipationPage(activityId, {
                    page,
                    limit: 100,
                    status: 'active',
                }),
                { resource: 'Activity participation roster' },
            );
        },
        enabled: !!activityId && !!profile?.tenant_id,
    });
};
