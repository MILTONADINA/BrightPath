/**
 * Hook for network owners to fetch organization-wide analytics
 */

import { useQuery } from "@tanstack/react-query";
import * as analyticsApi from "@/lib/api/analytics";
import { useAuth } from "@/contexts/AuthContext";

// Re-export types from API
export type { NetworkAnalytics } from "@/lib/api/analytics";

export function useNetworkAnalytics(
  organizationId?: string,
  startDate?: Date,
  endDate?: Date
) {
  const { profile } = useAuth();

  return useQuery<analyticsApi.NetworkAnalytics>({
    queryKey: ["network-analytics", organizationId, startDate, endDate],
    queryFn: async () => {
      if (!organizationId) {
        throw new Error("Organization ID is required");
      }
      return analyticsApi.fetchNetworkAnalytics(organizationId, startDate, endDate);
    },
    enabled: !!organizationId && !!profile,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
}

export function useOrganizations() {
  const { user } = useAuth();

  return useQuery({
    queryKey: ["user-organizations", user?.id],
    queryFn: async () => {
      if (!user?.id) throw new Error("Not authenticated");
      return analyticsApi.fetchUserOrganizations(user.id);
    },
    enabled: !!user,
  });
}

export function useOrganizationTenants(organizationId?: string) {
  return useQuery({
    queryKey: ["organization-tenants", organizationId],
    queryFn: async () => {
      if (!organizationId) return [];
      return analyticsApi.fetchOrganizationTenants(organizationId);
    },
    enabled: !!organizationId,
  });
}

export function usePolicyTemplates(organizationId?: string) {
  return useQuery({
    queryKey: ["policy-templates", organizationId],
    queryFn: async () => {
      if (!organizationId) return [];
      return analyticsApi.fetchPolicyTemplates(organizationId);
    },
    enabled: !!organizationId,
  });
}
