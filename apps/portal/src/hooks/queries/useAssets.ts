/**
 * React Query Hooks for Asset Management - with authorization
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import * as assetsApi from '@/lib/api/assets';
import { useAuth } from '@/contexts/AuthContext';
import { requirePermission } from '@/lib/authorization/checkPermissions';
import { logAuditEvent } from '@/lib/audit/auditLogger';

export type { Asset, AssetCategory, CreateAssetInput } from '@/lib/api/assets';

// Queries
export function useAssetCategories() { return useQuery({ queryKey: ['asset-categories'], queryFn: assetsApi.fetchAssetCategories }); }
export function useAssets(filters?: { category_id?: string; status?: assetsApi.Asset['status']; assigned_to?: string; search?: string; page?: number; limit?: number }) { return useQuery({ queryKey: ['assets', filters], queryFn: () => assetsApi.fetchAssets(filters) }); }
export function useAsset(id: string) { return useQuery({ queryKey: ['assets', id], queryFn: () => assetsApi.fetchAssetById(id), enabled: !!id }); }
export function useAssetStats() { return useQuery({ queryKey: ['asset-stats'], queryFn: assetsApi.getAssetStats }); }

// Mutations
export function useCreateAssetCategory() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async (category: Parameters<typeof assetsApi.createAssetCategory>[0]) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "asset_categories");
      const result = await assetsApi.createAssetCategory(category);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "asset_category.created", entityType: "asset_category", entityId: result?.id, details: { name: category.name } });
      return result;
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ['asset-categories'] }); toast.success('Category created'); },
    onError: (error: Error) => { toast.error(error.message || 'Failed to create category'); },
  });
}

export function useCreateAsset() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async (asset: assetsApi.CreateAssetInput) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "assets");
      const result = await assetsApi.createAsset(asset);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "asset.created", entityType: "asset", entityId: result?.id, details: { name: asset.asset_name } });
      return result;
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ['assets'] }); toast.success('Asset created'); },
    onError: (error: Error) => { toast.error(error.message || 'Failed to create asset'); },
  });
}

export function useUpdateAsset() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async ({ id, updates }: { id: string; updates: Partial<assetsApi.Asset> }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "assets", id);
      const result = await assetsApi.updateAsset(id, updates);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "asset.updated", entityType: "asset", entityId: id, details: { updates: Object.keys(updates) } });
      return result;
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ['assets'] }); toast.success('Asset updated'); },
    onError: (error: Error) => { toast.error(error.message || 'Failed to update asset'); },
  });
}

export function useDeleteAsset() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async (id: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "delete", "assets", id);
      const result = await assetsApi.deleteAsset(id);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "asset.deleted", entityType: "asset", entityId: id, details: { deleted: true } });
      return result;
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ['assets'] }); toast.success('Asset deleted'); },
    onError: (error: Error) => { toast.error(error.message || 'Failed to delete asset'); },
  });
}

export function useAssignAsset() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async ({ id, assignedTo, notes }: { id: string; assignedTo: string; notes?: string }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "assets", id);
      const result = await assetsApi.assignAsset(id, assignedTo, notes);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "asset.assigned", entityType: "asset", entityId: id, details: { assignedTo } });
      return result;
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ['assets'] }); toast.success('Asset assigned'); },
    onError: (error: Error) => { toast.error(error.message || 'Failed to assign asset'); },
  });
}

export function useUnassignAsset() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async (id: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "assets", id);
      const result = await assetsApi.unassignAsset(id);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "asset.unassigned", entityType: "asset", entityId: id, details: { unassigned: true } });
      return result;
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ['assets'] }); toast.success('Asset unassigned'); },
    onError: (error: Error) => { toast.error(error.message || 'Failed to unassign asset'); },
  });
}
