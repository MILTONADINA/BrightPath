/**
 * Assets - CRUD mutations
 */

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { backendApi } from '@/lib/backend-api';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import { requirePermission } from '@/lib/authorization/checkPermissions';
import { logAuditEvent } from '@/lib/audit/auditLogger';
import type { Asset, AssetInsert, AssetUpdate } from './types';

export const useCreateAsset = () => {
    const queryClient = useQueryClient();
    const { profile } = useAuth();

    return useMutation({
        mutationFn: async (asset: AssetInsert): Promise<Asset> => {
            if (!profile?.id || !profile?.tenant_id) throw new Error('Not authenticated');

            await requirePermission(profile.id, "create", "assets");

            const response = await backendApi.post<Asset>('/assets', asset);

            await logAuditEvent({
                userId: profile.id,
                tenantId: profile.tenant_id,
                action: "asset.created",
                entityType: "asset",
                entityId: response.data.id,
                details: { name: asset.asset_name },
            });

            return response.data;
        },
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: ['assets'] });
            toast.success('Asset created successfully');
        },
        onError: (error: Error) => {
            toast.error(`Failed to create asset: ${error.message}`);
        },
    });
};

export const useUpdateAsset = () => {
    const queryClient = useQueryClient();
    const { profile } = useAuth();

    return useMutation({
        mutationFn: async ({ id, updates }: { id: string; updates: AssetUpdate }): Promise<Asset> => {
            if (!profile?.id || !profile?.tenant_id) throw new Error('Not authenticated');

            await requirePermission(profile.id, "update", "assets", id);

            const response = await backendApi.patch<Asset>(`/assets/${id}`, updates);

            await logAuditEvent({
                userId: profile.id,
                tenantId: profile.tenant_id,
                action: "asset.updated",
                entityType: "asset",
                entityId: id,
                details: { updates: Object.keys(updates) },
            });

            return response.data;
        },
        onSuccess: async (result) => {
            await Promise.all([
              queryClient.invalidateQueries({ queryKey: ['assets'] }),
              queryClient.invalidateQueries({ queryKey: ['asset', result.id] }),
            ]);
            toast.success('Asset updated successfully');
        },
        onError: (error: Error) => {
            toast.error(`Failed to update asset: ${error.message}`);
        },
    });
};

export const useDeleteAsset = () => {
    const queryClient = useQueryClient();
    const { profile } = useAuth();

    return useMutation({
        mutationFn: async (id: string): Promise<{ id: string }> => {
            if (!profile?.id || !profile?.tenant_id) throw new Error('Not authenticated');

            await requirePermission(profile.id, "delete", "assets", id);

            await backendApi.delete(`/assets/${id}`);

            await logAuditEvent({
                userId: profile.id,
                tenantId: profile.tenant_id,
                action: "asset.deleted",
                entityType: "asset",
                entityId: id,
                details: { deleted: true },
            });

            return { id };
        },
        onSuccess: async (result) => {
            await Promise.all([
              queryClient.invalidateQueries({ queryKey: ['assets'] }),
              queryClient.invalidateQueries({ queryKey: ['asset', result.id] }),
            ]);
            toast.success('Asset deleted successfully');
        },
        onError: (error: Error) => {
            toast.error(`Failed to delete asset: ${error.message}`);
        },
    });
};
