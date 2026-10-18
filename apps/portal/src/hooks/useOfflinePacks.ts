/**
 * Offline Packs Hook - with authorization
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import * as offlineApi from "@/lib/api/offline";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/useToast";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";
import {
  fetchCoursesForPacks,
  fetchDepartmentsForPacks,
  fetchOfflinePacks as fetchPacksForPage,
  createOfflinePack as createPackForPage,
  type PackFormData,
} from "@/lib/api/offlinePacks";

export type { OfflinePack } from "@/lib/api/offline";
export type { PackFormData };

export function useOfflinePacks(classId?: string) {
  const { profile } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: packs, isLoading, error, refetch } = useQuery({
    queryKey: ["offline-packs", classId, profile?.tenant_id],
    // fetchOfflinePacks(classId?) derives tenant from the JWT — passing tenant_id
    // leading pushed classId into a dropped slot (classId filter = tenant UUID).
    queryFn: async () => { if (!profile?.tenant_id) return []; return offlineApi.fetchOfflinePacks(classId); },
    enabled: !!profile?.tenant_id,
  });

  const createMutation = useMutation({
    mutationFn: async (packData: Omit<offlineApi.OfflinePack, 'id' | 'created_at' | 'tenant_id' | 'download_count' | 'version'>) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "offline_packs");
      const result = await offlineApi.createOfflinePack({ ...packData, tenant_id: profile.tenant_id });
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "offline_pack.created", entityType: "offline_pack", entityId: result?.id, details: { name: packData.name } });
      return result;
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ["offline-packs"] }); toast({ title: "Offline pack created", description: "Content is now available for offline download." }); },
    onError: (error: unknown) => { toast({ title: "Failed to create offline pack", description: (error instanceof Error ? error.message : String(error)), variant: "destructive" }); },
  });

  const downloadMutation = useMutation({
    mutationFn: async ({ packId, deviceInfo }: { packId: string; deviceInfo: Record<string, unknown> }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "read", "offline_packs", packId);
      const result = await offlineApi.recordPackDownload(packId, profile.id, deviceInfo);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "offline_pack.downloaded", entityType: "offline_pack", entityId: packId, details: { deviceInfo } });
      return result;
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ["offline-packs"] }); toast({ title: "Download started", description: "Offline pack is being downloaded to your device." }); },
    onError: (error: unknown) => { toast({ title: "Download failed", description: (error instanceof Error ? error.message : String(error)), variant: "destructive" }); },
  });

  // INV-TRUTH-001: callers need the rejected read and a real retry; exposing
  // only `packs || []` made an outage indistinguishable from no available packs.
  return { packs: packs || [], isLoading, error, refetch, createPack: createMutation.mutate, downloadPack: downloadMutation.mutate, canDownload: offlineApi.OFFLINE_PACK_DOWNLOAD_AVAILABLE, isCreating: createMutation.isPending, isDownloading: downloadMutation.isPending };
}

// ============================================================================
// PAGE-SPECIFIC HOOKS
// ============================================================================

/**
 * Hook to fetch offline packs for management page
 */
export function useOfflinePacksForPage() {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ["offline-packs", profile?.tenant_id],
    queryFn: fetchPacksForPage,
    enabled: !!profile?.tenant_id,
  });
}

/**
 * Hook to fetch courses for dropdown
 */
export function useCoursesForPacks() {
  return useQuery({
    queryKey: ["courses"],
    queryFn: fetchCoursesForPacks,
  });
}

/**
 * Hook to fetch departments for dropdown
 */
export function useDepartmentsForPacks() {
  return useQuery({
    queryKey: ["departments"],
    queryFn: fetchDepartmentsForPacks,
  });
}

/**
 * Hook to create pack for management page
 */
export function useCreatePackForPage(
  closeDialog: () => void,
  resetForm: () => void
) {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  return useMutation({
    // createOfflinePack (offlinePacks.ts) takes a SINGLE PackFormData arg and
    // derives tenant from the JWT server-side. Passing tenant_id as a leading
    // arg shifted `data` off the end, dropping name/description/courseId.
    mutationFn: (data: PackFormData) => createPackForPage(data),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["offline-packs"] });
      toast({ title: "Offline pack created successfully" });
      closeDialog();
      resetForm();
    },
    onError: (error: Error) => {
      toast({
        title: "Failed to create pack",
        description: error.message,
        variant: "destructive",
      });
    },
  });
}
