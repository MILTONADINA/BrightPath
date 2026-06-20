/**
 * Platform Settings JSON Hooks (Webhooks, Email Templates, etc.)
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { logAuditEvent } from "@/lib/audit/auditLogger";
import { requirePermission } from "@/lib/authorization/checkPermissions";

export function usePlatformSettingsValue<T>(key: string) {
  return useQuery({
    queryKey: ["platform-settings", key],
    queryFn: async () => {
      const { fetchPlatformSettingsValue } = await import("@/lib/api/platform");
      return fetchPlatformSettingsValue<T>(key);
    },
    staleTime: 5 * 60 * 1000,
  });
}

export function useSavePlatformSettingsArrayItem<T extends { id: string }>() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (params: { key: string; existingItems: T[]; item: T }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "manage", "platform_settings");

      const { updatePlatformSettingsArray } = await import("@/lib/api/platform");
      await updatePlatformSettingsArray(params.key, params.existingItems, params.item);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "platform_setting.updated",
        entityType: "platform_setting",
        entityId: params.key,
        details: { itemId: params.item.id },
      });
    },
    onSuccess: (_, { key }) => {
      queryClient.invalidateQueries({ queryKey: ["platform-settings", key] });
      toast.success("Saved");
    },
    onError: (error: Error) => {
      toast.error(`Failed to save: ${error.message}`);
    },
  });
}

export function useDeletePlatformSettingsArrayItem<T extends { id: string }>() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (params: { key: string; existingItems: T[]; itemId: string }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "manage", "platform_settings");

      const { deletePlatformSettingsArrayItem } = await import("@/lib/api/platform");
      await deletePlatformSettingsArrayItem(params.key, params.existingItems, params.itemId);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "platform_setting.deleted",
        entityType: "platform_setting",
        entityId: params.key,
        details: { itemId: params.itemId },
      });
    },
    onSuccess: (_, { key }) => {
      queryClient.invalidateQueries({ queryKey: ["platform-settings", key] });
      toast.success("Deleted");
    },
    onError: (error: Error) => {
      toast.error(`Failed to delete: ${error.message}`);
    },
  });
}

export function useTestPlatformWebhook() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (webhookId: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "manage", "platform_settings");

      const { testPlatformWebhook } = await import("@/lib/api/platform");
      const result = await testPlatformWebhook(webhookId);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "platform_setting.webhook_tested",
        entityType: "platform_setting",
        entityId: "webhooks",
        details: { itemId: webhookId, ok: result.ok, status: result.status },
      });

      return result;
    },
    onSuccess: (result) => {
      // last_status / last_triggered_at were persisted server-side — refresh.
      queryClient.invalidateQueries({ queryKey: ["platform-settings", "webhooks"] });
      if (result.ok) {
        toast.success("Test successful", {
          description: `Webhook responded with ${result.status} in ${result.latencyMs}ms`,
        });
      } else {
        toast.error("Test failed", {
          description: result.error ?? `Webhook responded with ${result.status ?? "no status"}`,
        });
      }
    },
    onError: (error: Error) => {
      toast.error("Test failed", { description: error.message });
    },
  });
}

export function useSavePlatformSettingsValue() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (params: { key: string; value: unknown }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "manage", "platform_settings");

      const { savePlatformSettingsValue } = await import("@/lib/api/platform");
      await savePlatformSettingsValue(params.key, params.value);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "platform_setting.updated",
        entityType: "platform_setting",
        entityId: params.key,
      });
    },
    onSuccess: (_, { key }) => {
      queryClient.invalidateQueries({ queryKey: ["platform-settings", key] });
    },
    onError: (error: Error) => {
      toast.error(`Failed to save: ${error.message}`);
    },
  });
}
