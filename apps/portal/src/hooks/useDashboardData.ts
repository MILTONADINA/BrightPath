import { useQuery } from "@tanstack/react-query";
import * as analyticsApi from "@/lib/api/analytics";
import { useAuth } from "@/contexts/AuthContext";
import { getConfig } from "@/lib/config";

// Re-export types from API
export type { DashboardOverviewData, DashboardAlert } from "@/lib/api/analytics";

export function useDashboardOverview() {
  const { profile } = useAuth();
  const config = getConfig();

  return useQuery({
    queryKey: ["dashboard-overview", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return null;
      return analyticsApi.fetchDashboardOverview(profile.tenant_id);
    },
    enabled: !!profile?.tenant_id,
    refetchInterval: config.polling.dashboardRefetchMs,
  });
}

export function useRecentAlerts() {
  const { profile } = useAuth();
  const config = getConfig();

  return useQuery({
    queryKey: ["recent-alerts", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];
      return analyticsApi.fetchRecentAlerts(profile.tenant_id, config.database.queryLimit);
    },
    enabled: !!profile?.tenant_id,
  });
}
