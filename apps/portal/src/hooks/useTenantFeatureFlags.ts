import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import * as tenantApi from "@/lib/api/tenant";
import { useToast } from "@/hooks/useToast";
import { useAuth } from "@/contexts/AuthContext";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";

export type { TenantFeatureFlag } from "@/lib/api/tenant";

export const useTenantFeatureFlags = (tenantId?: string) => {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  const { data: flags, isLoading, error, refetch } = useQuery({
    queryKey: ["tenant-feature-flags", tenantId],
    queryFn: async () => { return tenantApi.fetchTenantFeatureFlags(tenantId); },
  });

  const toggleFlag = useMutation({
    mutationFn: async ({ id, is_enabled }: { id: string; is_enabled: boolean }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "feature_flags", id);
      const result = await tenantApi.toggleFeatureFlag(id, is_enabled);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "feature_flag.toggled", entityType: "feature_flag", entityId: id, details: { is_enabled } });
      return result;
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ["tenant-feature-flags"] }); toast({ title: "Success", description: "Feature flag updated" }); },
    onError: (error: Error) => { toast({ title: "Error", description: `Failed to update flag: ${error.message}`, variant: "destructive" }); },
  });

  const createFlag = useMutation({
    mutationFn: async (flag: Omit<tenantApi.TenantFeatureFlag, "id" | "created_at" | "updated_at">) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "feature_flags");
      const result = await tenantApi.createFeatureFlag(flag);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "feature_flag.created", entityType: "feature_flag", entityId: result?.id, details: { feature_key: flag.feature_key } });
      return result;
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ["tenant-feature-flags"] }); toast({ title: "Success", description: "Feature flag created" }); },
    onError: (error: Error) => { toast({ title: "Error", description: `Failed to create flag: ${error.message}`, variant: "destructive" }); },
  });

  return { flags, isLoading, error, refetch, toggleFlag: toggleFlag.mutate, createFlag: createFlag.mutate };
};
