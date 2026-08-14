import { useQuery } from "@tanstack/react-query";
import * as analyticsApi from "@/lib/api/analytics";
import { useAuth } from "@/contexts/AuthContext";

// Re-export types from API
export type { UsageData, UsageSnapshot } from "@/lib/api/analytics";

export function useUsageTracking() {
  const { profile } = useAuth();

  // Get current usage for the tenant
  const { data: currentUsage, isLoading, error, refetch } = useQuery({
    queryKey: ["current-usage", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return null;
      return analyticsApi.fetchCurrentUsage(profile.tenant_id);
    },
    enabled: !!profile?.tenant_id,
  });

  const trackUsage = async (_metric: "sms" | "whatsapp" | "api_call") => {
    // This could be expanded to track real-time usage increments
  };

  return {
    currentUsage,
    isLoading,
    error,
    refetch,
    trackUsage,
  };
}
