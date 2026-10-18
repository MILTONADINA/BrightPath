/**
 * Assets - assignments and statistics
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { backendApi } from '@/lib/backend-api';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import { prodConsole } from '@/lib/production-logger';
import { requirePermission } from '@/lib/authorization/checkPermissions';
import { logAuditEvent } from '@/lib/audit/auditLogger';
import type { Asset, AssetStats } from './types';

export const useAssignAsset = () => {
    const queryClient = useQueryClient();
    const { profile } = useAuth();

    return useMutation({
        mutationFn: async ({
            assetId,
            assignedTo,
            notes
        }: {
            assetId: string;
            assignedTo: string;
            notes?: string;
        }): Promise<Asset> => {
            if (!profile?.id || !profile?.tenant_id) throw new Error('Not authenticated');

            await requirePermission(profile.id, "update", "assets", assetId);

            const response = await backendApi.post<Asset>(`/assets/${assetId}/assign`, {
                assigned_to: assignedTo,
                notes,
            });

            await logAuditEvent({
                userId: profile.id,
                tenantId: profile.tenant_id,
                action: "asset.assigned",
                entityType: "asset",
                entityId: assetId,
                details: { assignedTo },
            });

            return response.data;
        },
        onSuccess: async (result) => {
            await Promise.all([
              queryClient.invalidateQueries({ queryKey: ['assets'] }),
              queryClient.invalidateQueries({ queryKey: ['asset', result.id] }),
            ]);
            toast.success('Asset assigned successfully');
        },
        onError: (error: Error) => {
            toast.error(`Failed to assign asset: ${error.message}`);
        },
    });
};

export const useUnassignAsset = () => {
    const queryClient = useQueryClient();
    const { profile } = useAuth();

    return useMutation({
        mutationFn: async (assetId: string): Promise<Asset> => {
            if (!profile?.id || !profile?.tenant_id) throw new Error('Not authenticated');

            await requirePermission(profile.id, "update", "assets", assetId);

            const response = await backendApi.post<Asset>(`/assets/${assetId}/unassign`, {});

            await logAuditEvent({
                userId: profile.id,
                tenantId: profile.tenant_id,
                action: "asset.unassigned",
                entityType: "asset",
                entityId: assetId,
                details: { unassigned: true },
            });

            return response.data;
        },
        onSuccess: async (result) => {
            await Promise.all([
              queryClient.invalidateQueries({ queryKey: ['assets'] }),
              queryClient.invalidateQueries({ queryKey: ['asset', result.id] }),
            ]);
            toast.success('Asset unassigned successfully');
        },
        onError: (error: Error) => {
            toast.error(`Failed to unassign asset: ${error.message}`);
        },
    });
};

export const useTransferAssets = () => {
    const queryClient = useQueryClient();
    const { profile } = useAuth();

    return useMutation({
        mutationFn: async (transfers: Array<{
            asset_id: string;
            to_user: string;
            to_location?: string;
        }>): Promise<Asset[]> => {
            if (!profile?.id || !profile?.tenant_id) throw new Error('Not authenticated');

            await requirePermission(profile.id, "update", "assets");

            const response = await backendApi.post<Asset[]>('/assets/transfer', { transfers });

            await logAuditEvent({
                userId: profile.id,
                tenantId: profile.tenant_id,
                action: "assets.transferred",
                entityType: "assets",
                details: { count: transfers.length },
            });

            return response.data;
        },
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: ['assets'] });
            toast.success('Assets transferred successfully');
        },
        onError: (error: Error) => {
            toast.error(`Failed to transfer assets: ${error.message}`);
        },
    });
};

export const useAssetStats = () => {
    const { profile } = useAuth();

    return useQuery({
        queryKey: ['asset-stats', profile?.tenant_id],
        queryFn: async (): Promise<AssetStats | null> => {
            if (!profile?.tenant_id) {
                return null;
            }

            try {
                const response = await backendApi.get<AssetStats>('/assets/stats/overview');
                return response.data;
            } catch (error) {
                prodConsole.error('Failed to fetch asset stats:', error);
                throw error;
            }
        },
        enabled: !!profile?.tenant_id,
    });
};
