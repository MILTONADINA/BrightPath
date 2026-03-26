import { useQuery } from "@tanstack/react-query";
import { vendorService, SubscriptionMetrics } from "@/lib/api/vendor";

export type { SubscriptionMetrics };

export function useVendorMetrics() {
  return useQuery({
    queryKey: ["vendor-metrics"],
    queryFn: () => vendorService.fetchVendorMetrics(),
    staleTime: 60000, // 1 minute
  });
}
