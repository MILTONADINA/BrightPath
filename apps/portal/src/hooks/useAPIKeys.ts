import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import * as sessionsApi from "@/lib/api/sessions";
import { useToast } from "@/hooks/useToast";
import { useAuth } from "@/contexts/AuthContext";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";

// Re-export the legacy inventory row type.
export type { APIKey } from "@/lib/api/sessions";

export function useAPIKeys() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  const { data: inventory, isLoading, error, refetch } = useQuery({
    queryKey: ["api-keys"],
    queryFn: sessionsApi.fetchAPIKeyInventory,
  });
  const apiKeys = inventory?.keys;
  const enforcement = inventory?.enforcement ?? null;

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
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["api-keys"] });
      toast({ title: "API Key Revoked", description: "The API key has been deactivated" });
    },
    onError: (error: Error) => {
      toast({ title: "Error revoking API key", description: error.message, variant: "destructive" });
    },
  });

  return {
    apiKeys,
    isLoading,
    error,
    refetch,
    enforcement,
    revokeAPIKey: revokeAPIKey.mutateAsync,
  };
}
