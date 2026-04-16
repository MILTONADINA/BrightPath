/**
 * API Keys hooks
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import {
  fetchApiKeys,
  saveApiKeys,
  type ApiKey,
} from "@/lib/api/platform";
import { logAuditEvent } from "@/lib/audit/auditLogger";
import { requirePermission } from "@/lib/authorization/checkPermissions";

export function useApiKeys() {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ["platform-api-keys", profile?.tenant_id],
    queryFn: fetchApiKeys,
    enabled: !!profile?.tenant_id,
    staleTime: 5 * 60 * 1000,
  });
}

export function useCreateApiKey() {
  const queryClient = useQueryClient();
  const { data: existingKeys } = useApiKeys();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (payload: { name: string; permissions: string[] }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "create", "api_key");

      const newKey = `bp_${crypto.randomUUID().replace(/-/g, "").slice(0, 32)}`;
      const keyPrefix = newKey.slice(0, 8) + "...";

      const newApiKey: ApiKey = {
        id: crypto.randomUUID(),
        name: payload.name,
        key_prefix: keyPrefix,
        permissions: payload.permissions,
        last_used_at: null,
        created_at: new Date().toISOString(),
        expires_at: null,
        is_active: true,
        usage_count: 0,
      };

      const updatedKeys = [...(existingKeys || []), newApiKey];
      await saveApiKeys(updatedKeys);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "api_key.created",
        entityType: "api_key",
        entityId: newApiKey.id,
        details: { name: payload.name }
      });

      return newKey;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["platform-api-keys"] });
      toast.success("API key created");
    },
    onError: (error: Error) => {
      toast.error(`Failed to create key: ${error.message}`);
    },
  });
}

export function useDeleteApiKey() {
  const queryClient = useQueryClient();
  const { data: existingKeys } = useApiKeys();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (keyId: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "delete", "api_key", keyId);

      const updatedKeys = (existingKeys || []).filter(k => k.id !== keyId);
      await saveApiKeys(updatedKeys);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "api_key.deleted",
        entityType: "api_key",
        entityId: keyId,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["platform-api-keys"] });
      toast.success("API key deleted");
    },
    onError: (error: Error) => {
      toast.error(`Failed to delete key: ${error.message}`);
    },
  });
}

export function useToggleApiKey() {
  const queryClient = useQueryClient();
  const { data: existingKeys } = useApiKeys();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (keyId: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      // Update logic here? Assuming "toggle" permission or just "update"
      await requirePermission(profile.id, "update", "api_key", keyId);

      const updatedKeys = (existingKeys || []).map(k =>
        k.id === keyId ? { ...k, is_active: !k.is_active } : k
      );
      await saveApiKeys(updatedKeys);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "api_key.toggled",
        entityType: "api_key",
        entityId: keyId,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["platform-api-keys"] });
      toast.success("API key updated");
    },
  });
}
