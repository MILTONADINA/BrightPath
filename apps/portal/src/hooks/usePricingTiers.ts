/**
 * Hook to fetch pricing tiers from database
 * Replaces hard-coded pricing with dynamic configuration
 */

import { useQuery } from "@tanstack/react-query";
import * as tenantApi from "@/lib/api/tenant";

// Re-export types from API
export type { PricingTier } from "@/lib/api/tenant";

export function usePricingTiers() {
  return useQuery({
    queryKey: ["pricing-tiers"],
    queryFn: async () => {
      return tenantApi.fetchPricingTiers();
    },
    staleTime: 0, // Always fetch fresh data
    refetchOnMount: true,
  });
}
