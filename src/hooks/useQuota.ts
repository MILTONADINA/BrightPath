/**
 * Quota Hook - with authorization
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { checkQuotaAvailable, getCurrentUsage, checkAndIncrementQuota } from "@/lib/entitlements/quotaService";
import { useToast } from "@/hooks/useToast";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";

export function useQuota(counterKey: string) {
  const { profile } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: status, isLoading } = useQuery({
    queryKey: ["quota-status", profile?.tenant_id, counterKey],
    queryFn: async () => {
      if (!profile?.tenant_id) return null;
      return await checkQuotaAvailable(profile.tenant_id, counterKey, 1);
    },
    enabled: !!profile?.tenant_id,
    staleTime: 30000,
  });

  const { data: currentUsage } = useQuery({
    queryKey: ["quota-usage", profile?.tenant_id, counterKey],
    queryFn: async () => {
      if (!profile?.tenant_id) return 0;
      return await getCurrentUsage(profile.tenant_id, counterKey);
    },
    enabled: !!profile?.tenant_id,
    staleTime: 30000,
  });

  const incrementMutation = useMutation({
    mutationFn: async (increment: number = 1) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "update", "quota_counters");

      const result = await checkAndIncrementQuota(profile.tenant_id, counterKey, increment);

      if (result.allowed) {
        await logAuditEvent({
          userId: profile.id, tenantId: profile.tenant_id,
          action: "quota.incremented", entityType: "quota_counter",
          details: { counterKey, increment },
        });
      }

      return result;
    },
    onSuccess: (result) => {
      if (!result.allowed) {
        toast({ title: "Quota Exceeded", description: result.reason || "You've reached your limit for this feature.", variant: "destructive" });
      }
      queryClient.invalidateQueries({ queryKey: ["quota-status", profile?.tenant_id, counterKey] });
      queryClient.invalidateQueries({ queryKey: ["quota-usage", profile?.tenant_id, counterKey] });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: `Failed to check quota: ${error.message}`, variant: "destructive" });
    },
  });

  const checkAndUse = async (increment: number = 1): Promise<boolean> => {
    const result = await incrementMutation.mutateAsync(increment);
    return result.allowed;
  };

  return {
    status: status || null, currentUsage: currentUsage || 0, isLoading, checkAndUse,
    isAtWarningLevel: status && !status.unlimited && status.percentUsed && status.percentUsed >= 80,
    isAtLimit: status && !status.unlimited && !status.allowed,
  };
}
