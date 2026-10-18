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

  const statusQuery = useQuery({
    queryKey: ["quota-status", profile?.tenant_id, counterKey],
    queryFn: async () => {
      if (!profile?.tenant_id) return null;
      return await checkQuotaAvailable(profile.tenant_id, counterKey, 1);
    },
    enabled: !!profile?.tenant_id,
    staleTime: 30000,
  });

  const usageQuery = useQuery({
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
    onSuccess: async (result) => {
      if (!result.allowed) {
        toast({ title: "Quota Exceeded", description: result.reason || "You've reached your limit for this feature.", variant: "destructive" });
      }
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["quota-status", profile?.tenant_id, counterKey] }),
        queryClient.invalidateQueries({ queryKey: ["quota-usage", profile?.tenant_id, counterKey] }),
      ]);
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: `Failed to check quota: ${error.message}`, variant: "destructive" });
    },
  });

  const checkAndUse = async (increment: number = 1): Promise<boolean> => {
    const result = await incrementMutation.mutateAsync(increment);
    return result.allowed;
  };

  const hasTenant = Boolean(profile?.tenant_id);
  const hasCompleteData = statusQuery.data !== undefined && usageQuery.data !== undefined;
  const isError = statusQuery.isError || usageQuery.isError;
  const isLoading = hasTenant && (statusQuery.isPending || usageQuery.isPending);
  const availability: "idle" | "pending" | "ready" | "stale" | "error" = !hasTenant
    ? "idle"
    : isError
      ? (hasCompleteData ? "stale" : "error")
      : isLoading
        ? "pending"
        : hasCompleteData
          ? "ready"
          : "idle";
  const refetch = async () => {
    await Promise.all([statusQuery.refetch(), usageQuery.refetch()]);
  };
  const status = statusQuery.data ?? null;
  const currentUsage = usageQuery.data ?? null;
  const hasUsableStatus = availability === "ready" || availability === "stale";

  return {
    status,
    currentUsage,
    availability,
    isLoading,
    isError,
    isStale: availability === "stale",
    error: statusQuery.error ?? usageQuery.error ?? null,
    refetch,
    checkAndUse,
    isAtWarningLevel: hasUsableStatus && status
      ? Boolean(!status.unlimited && status.percentUsed !== undefined && status.percentUsed >= 80)
      : null,
    isAtLimit: hasUsableStatus && status ? Boolean(!status.unlimited && !status.allowed) : null,
  };
}
