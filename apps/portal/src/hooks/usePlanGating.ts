/**
 * Plan Gating & Entitlements Hook
 * Checks feature access based on tenant's active plan
 */

import { useQuery } from "@tanstack/react-query";
import * as tenantApi from "@/lib/api/tenant";
import { useAuth } from "@/contexts/AuthContext";

// Re-export types from API
export type { PlanEntitlement, TenantPlan, PlanDefinition } from "@/lib/api/tenant";

export function useTenantPlan() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["tenant-plan", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return null;
      return tenantApi.fetchTenantPlan(profile.tenant_id);
    },
    enabled: !!profile?.tenant_id,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
}

export function useEntitlements() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["entitlements", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];
      return tenantApi.fetchTenantEntitlements(profile.tenant_id);
    },
    enabled: !!profile?.tenant_id,
    staleTime: 5 * 60 * 1000,
  });
}

export function useFeatureAccess(featureKey: string) {
  const query = useEntitlements();
  const entitlements = query.data;

  const entitlement = entitlements?.find((e) => e.feature_key === featureKey);

  return {
    isEnabled: entitlement?.is_enabled ?? false,
    limit: entitlement?.limit_value ?? null,
    hasAccess: entitlement?.is_enabled ?? false,
    isKnown: query.isSuccess,
    isLoading: query.isLoading,
    isError: query.isError,
    error: query.error,
    refetch: query.refetch,
  };
}

export function useFeatureLimit(featureKey: string, currentUsage?: number) {
  const { data: entitlements } = useEntitlements();

  const entitlement = entitlements?.find((e) => e.feature_key === featureKey);

  const limit = entitlement?.limit_value;
  const isEnabled = entitlement?.is_enabled ?? false;

  if (!isEnabled) {
    return {
      canUse: false,
      limit: 0,
      used: currentUsage ?? 0,
      remaining: 0,
      isUnlimited: false,
      percentUsed: 100,
    };
  }

  if (limit === null || limit === undefined) {
    return {
      canUse: true,
      limit: null,
      used: currentUsage ?? 0,
      remaining: null,
      isUnlimited: true,
      percentUsed: 0,
    };
  }

  const used = currentUsage ?? 0;
  const remaining = Math.max(0, limit - used);
  const percentUsed = limit > 0 ? (used / limit) * 100 : 0;

  return {
    canUse: used < limit,
    limit,
    used,
    remaining,
    isUnlimited: false,
    percentUsed: Math.min(100, percentUsed),
  };
}

export function usePlanDefinitions() {
  return useQuery({
    queryKey: ["plan-definitions"],
    queryFn: async () => {
      return tenantApi.fetchPlanDefinitions();
    },
    staleTime: 10 * 60 * 1000, // 10 minutes
  });
}
