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
      return analyticsApi.fetchDashboardStats(profile.tenant_id, profile.school_id);
    },
    enabled: !!profile?.school_id,
  });
}

export function useRecentActivities() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["recent_activities", profile?.school_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];
      return analyticsApi.fetchRecentNotifications(profile.tenant_id);
    },
    enabled: !!profile?.tenant_id,
  });
}
