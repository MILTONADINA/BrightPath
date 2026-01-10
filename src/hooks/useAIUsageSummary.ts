import { useQuery } from "@tanstack/react-query";
import { getUsageSummary } from "@/lib/features/usageTracking";
import { PlanCode } from "@/lib/features/planMatrix";

export function useAIUsageSummary(tenantId?: string, planTier?: string) {
  return useQuery({
    queryKey: ["usage-summary", tenantId, planTier],
    queryFn: async () => {
      if (!tenantId || !planTier) return [];
      // Get plan code from tenant plan
      const planCode = planTier as PlanCode;
      return await getUsageSummary(tenantId, planCode);
    },
    enabled: !!tenantId && !!planTier,
  });
}
