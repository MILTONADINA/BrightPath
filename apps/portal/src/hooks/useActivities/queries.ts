/**
 * Activities - queries
 */

import { useQuery } from '@tanstack/react-query';
import { backendApi } from '@/lib/backend-api';
import { useAuth } from '@/contexts/AuthContext';
import { prodConsole } from '@/lib/production-logger';
import { fetchAllRows } from '@/lib/api/pagination';
import { pageOfRows, sortRows } from '@/lib/api/row-order';
import type {
    Activity,
    ActivityListFilters,
    ActivityPage,
    ApiError,
    Participant,
    ParticipantPage,
    ParticipationListFilters,
} from './types';

const emptyActivityPage = (page: number, limit: number): ActivityPage => ({
    data: [],
    meta: { total: 0, page, limit, hasMore: false },
});

// /activities is a keyset list ordered by id. The admin table is page-numbered,
// so the query reads every matching row once (keyed by the filters, NOT the
// page) and `select` cuts the requested page from it: paging never refetches.
export const useActivities = (filters: ActivityListFilters = {}) => {
    const { profile } = useAuth();
    const { page = 1, limit = 25, ...query } = filters;

    return useQuery({
        queryKey: ['extra-curricular-activities', profile?.tenant_id, query],
        queryFn: async (): Promise<Activity[]> => {
            if (!profile?.tenant_id) return [];
            try {
                const rows = await fetchAllRows<Activity>(
                    (after) => backendApi.get('/activities', {
                        params: { ...query, limit: 100, ...(after ? { after } : {}) },
                    }),
                    { resource: 'Activities', maxRows: 10_000 },
                );
                return sortRows(rows, (row) => row.activity_name);
            } catch (error) {
                prodConsole.error('Failed to fetch activities:', error);
                throw error;
            }
        },
        select: (rows): ActivityPage =>
            profile?.tenant_id ? pageOfRows(rows, page, limit) : emptyActivityPage(page, limit),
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

async function fetchParticipationRows(
    activityId: string,
    filters: Pick<ParticipationListFilters, 'status' | 'search'>,
): Promise<Participant[]> {
    const rows = await fetchAllRows<Participant>(
        (after) => backendApi.get('/activities/participation/list', {
            params: {
                activityId,
                limit: 100,
                ...(filters.status ? { status: filters.status } : {}),
                ...(filters.search?.trim() ? { search: filters.search.trim() } : {}),
                ...(after ? { after } : {}),
            },
        }),
        { resource: 'Activity participation', maxRows: 10_000 },
    );
    // Keyset pages arrive by id; the roster shows the latest joiners first.
    return sortRows(rows, (row) => row.joined_date, 'desc');
}

export const useActivityParticipation = (
    activityId?: string,
    filters: ParticipationListFilters = {},
) => {
    const { profile } = useAuth();
    const { page = 1, limit = 25, ...query } = filters;

    return useQuery({
        queryKey: ['activity-participation', activityId, profile?.tenant_id, query],
        queryFn: async (): Promise<Participant[]> => {
            if (!profile?.tenant_id || !activityId) return [];
            try {
                return await fetchParticipationRows(activityId, query);
            } catch (error) {
                prodConsole.error('Failed to fetch activity participation:', error);
                throw error;
            }
        },
        select: (rows): ParticipantPage => pageOfRows(rows, page, limit),
        enabled: !!activityId && !!profile?.tenant_id,
    });
};

export const useCompleteActivityParticipation = (activityId?: string) => {
    const { profile } = useAuth();
    return useQuery({
        queryKey: ['activity-participation-complete', activityId, profile?.tenant_id],
        queryFn: async () => {
            if (!profile?.tenant_id || !activityId) return [];
            return fetchParticipationRows(activityId, { status: 'active' });
        },
        enabled: !!activityId && !!profile?.tenant_id,
    });
};
