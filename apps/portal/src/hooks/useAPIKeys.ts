import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import * as sessionsApi from "@/lib/api/sessions";
import { useToast } from "@/hooks/useToast";
import { useAuth } from "@/contexts/AuthContext";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";

// Re-export types from API
export type { APIKey } from "@/lib/api/sessions";

export function useAPIKeys() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  const { data: apiKeys, isLoading, error, refetch } = useQuery({
    queryKey: ["api-keys"],
    queryFn: async () => {
      return sessionsApi.fetchAPIKeys();
    },
  });

  const createAPIKey = useMutation({
    mutationFn: async (params: { name: string; permissions: string[]; rate_limit?: number; expires_at?: string }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "create", "api_keys");

      const result = await sessionsApi.createAPIKey(params);

      await logAuditEvent({
        userId: profile.id, tenantId: profile.tenant_id,
        action: "api_key.created", entityType: "api_key", entityId: result.key.id,
        details: { name: params.name },
      });

      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["api-keys"] });
      toast({ title: "API Key Created", description: "Save the key securely, it won't be shown again" });
    },
    onError: (error: Error) => {
      toast({ title: "Error creating API key", description: error.message, variant: "destructive" });
    },
  });

  const revokeAPIKey = useMutation({
    mutationFn: async (id: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "delete", "api_keys", id);

      const result = await sessionsApi.revokeAPIKey(id);

      await logAuditEvent({
        userId: profile.id, tenantId: profile.tenant_id,
        action: "api_key.revoked", entityType: "api_key", entityId: id,
        details: { revoked: true },
      });

      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["api-keys"] });
      toast({ title: "API Key Revoked", description: "The API key has been deactivated" });
    },
    onError: (error: Error) => {
      toast({ title: "Error revoking API key", description: error.message, variant: "destructive" });
    },
  });

  return { apiKeys, isLoading, error, refetch, createAPIKey: createAPIKey.mutate, revokeAPIKey: revokeAPIKey.mutate };
}
