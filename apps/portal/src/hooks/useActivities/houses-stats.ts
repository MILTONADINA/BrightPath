/**
 * Activities - house system and statistics
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { backendApi } from '@/lib/backend-api';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import { prodConsole } from '@/lib/production-logger';
import { requirePermission } from '@/lib/authorization/checkPermissions';
import { logAuditEvent } from '@/lib/audit/auditLogger';
import type { ActivitiesStats, HouseLeaderboardEntry } from './types';

export const useHouses = () => {
    const { profile } = useAuth();

    return useQuery({
        queryKey: ['houses', profile?.tenant_id],
        queryFn: async () => {
            if (!profile?.tenant_id) return [];

            try {
                const response = await backendApi.get('/activities/houses/list');
                return response.data || [];
            } catch (error) {
                prodConsole.error('Failed to fetch houses:', error);
                throw error;
            }
        },
        enabled: !!profile?.tenant_id,
    });
};

export const useHousePointsLeaderboard = (academicYearId?: string) => {
    const { profile } = useAuth();

    return useQuery({
        queryKey: ['house-leaderboard', academicYearId, profile?.tenant_id],
        queryFn: async (): Promise<HouseLeaderboardEntry[]> => {
            if (!profile?.tenant_id) return [];

            try {
                const params = new URLSearchParams();
                if (academicYearId) params.append('academicYearId', academicYearId);

                const response = await backendApi.get<HouseLeaderboardEntry[]>(`/activities/houses/leaderboard?${params.toString()}`);
                return response.data || [];
            } catch (error) {
                prodConsole.error('Failed to fetch house leaderboard:', error);
                throw error;
            }
        },
        enabled: !!profile?.tenant_id,
    });
};

export const useAwardHousePoints = () => {
    const queryClient = useQueryClient();
    const { profile } = useAuth();

    return useMutation({
        mutationFn: async ({
            houseId,
            data
        }: {
            houseId: string;
            data: {
                studentId?: string;
                points: number;
                reason: string;
                category?: string;
            };
        }) => {
            if (!profile?.id || !profile?.tenant_id) throw new Error('Not authenticated');

            await requirePermission(profile.id, "create", "house_points");

            const response = await backendApi.post(`/activities/houses/${houseId}/points`, data);

            await logAuditEvent({
                userId: profile.id,
                tenantId: profile.tenant_id,
                action: "house.points_awarded",
                entityType: "house_points",
                entityId: response.data?.id,
                details: { houseId, points: data.points, reason: data.reason },
            });

            return response.data;
        },
        onSuccess: () => {
            void queryClient.invalidateQueries({ queryKey: ['house-leaderboard'] });
            toast.success('House points awarded successfully');
        },
        onError: (error: Error) => {
            toast.error(`Failed to award points: ${error.message}`);
        },
    });
};

export const useActivitiesStats = () => {
    const { profile } = useAuth();

    return useQuery({
        queryKey: ['activities-stats', profile?.tenant_id],
        queryFn: async () => {
            if (!profile?.tenant_id) return null;

            try {
                const response = await backendApi.get<ActivitiesStats>('/activities/stats/overview');
                return response.data;
            } catch (error) {
                prodConsole.error('Failed to fetch activities stats:', error);
                throw error;
            }
        },
        enabled: !!profile?.tenant_id,
    });
};
