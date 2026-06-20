import { useQuery } from "@tanstack/react-query";
import * as analyticsApi from "@/lib/api/analytics";

export type { SystemHealthMetric } from "@/lib/api/analytics";

// System health is a read-only, server-computed snapshot. There is no backend
// write endpoint, so this hook exposes only the fetched metrics.
export const useSystemHealth = (tenantId?: string) => {
  const { data: metrics, isLoading, error } = useQuery({
    queryKey: ["system-health", tenantId],
    queryFn: async () => analyticsApi.fetchSystemHealthMetrics(tenantId),
  });

  return { metrics, isLoading, error };
};
