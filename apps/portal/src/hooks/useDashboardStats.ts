import { useQuery } from "@tanstack/react-query";
import * as analyticsApi from "@/lib/api/analytics";
import { useAuth } from "@/contexts/AuthContext";

// Re-export types from API
export type { DashboardStats } from "@/lib/api/analytics";

export function useDashboardStats() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["dashboard_stats", profile?.school_id],
    queryFn: async () => {
      if (!profile?.school_id || !profile?.tenant_id) return null;
      // R25-SWEEP: the api-client function is getDashboardStats() (GET
      // /analytics/dashboard/stats), and tenant/school are derived from the JWT.
      // The previous call referenced a non-existent `fetchDashboardStats` (a runtime
      // `is not a function` crash in StatsOverview) and passed tenant_id/school_id.
      return analyticsApi.getDashboardStats();
    },
    enabled: !!profile?.school_id,
  });
}

export function useRecentActivities() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["recent_activities", profile?.school_id],
    // R25-SWEEP: the previous body called a non-existent
    // `analyticsApi.fetchRecentNotifications` (runtime crash). No backend
    // recent-activity analytics endpoint exists for this hook (the live activity
    // feed uses useActivityFeed), so degrade honestly to an empty list rather than
    // calling a phantom function. Real activity data flows through useActivityFeed.
    queryFn: async () => [],
    enabled: !!profile?.tenant_id,
  });
}
