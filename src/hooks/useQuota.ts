/**
 * Quota Hook
 * React hook for quota management and tracking
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import {
  checkQuotaAvailable,
  getCurrentUsage,
  checkAndIncrementQuota,
  QuotaStatus
} from "@/lib/entitlements/quotaService";
import { useToast } from "@/hooks/use-toast";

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
    staleTime: 30000, // 30 seconds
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
      if (!profile?.tenant_id) {
        throw new Error("No tenant ID");
      }
      return await checkAndIncrementQuota(profile.tenant_id, counterKey, increment);
    },
    onSuccess: (result) => {
      if (!result.allowed) {
        toast({
          title: "Quota Exceeded",
          description: result.reason || "You've reached your limit for this feature.",
          variant: "destructive",
        });
      }
      
      // Invalidate queries to refresh UI
      queryClient.invalidateQueries({ 
        queryKey: ["quota-status", profile?.tenant_id, counterKey] 
      });
      queryClient.invalidateQueries({ 
        queryKey: ["quota-usage", profile?.tenant_id, counterKey] 
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: `Failed to check quota: ${error.message}`,
        variant: "destructive",
      });
    },
  });

  const checkAndUse = async (increment: number = 1): Promise<boolean> => {
    const result = await incrementMutation.mutateAsync(increment);
    return result.allowed;
  };

  return {
    status: status || null,
    currentUsage: currentUsage || 0,
    isLoading,
    checkAndUse,
    isAtWarningLevel: status && !status.unlimited && status.percentUsed && status.percentUsed >= 80,
    isAtLimit: status && !status.unlimited && !status.allowed,
  };
}
