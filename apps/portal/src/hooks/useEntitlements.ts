/**
 * Entitlements Hook (V2)
 * Unified hook for feature access and quota management
 */

import { useQuery } from "@tanstack/react-query";
import { useCallback } from "react";
import { useAuth } from "@/contexts/AuthContext";
import {
  getTenantEntitlements,
  hasFeatureAccess,
  getFeatureLimit,
  checkFeatureAccess,
} from "@/lib/entitlements/entitlementsService";
import { getTenantSubscription } from "@/lib/entitlements/planService";

export function useEntitlements() {
  const { profile, user } = useAuth();

  const subscriptionQuery = useQuery({
    queryKey: ["tenant-subscription", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return null;
      return await getTenantSubscription(profile.tenant_id);
    },
    enabled: !!profile?.tenant_id,
    staleTime: 300000, // 5 minutes
  });
  const { data: subscription, isLoading: subscriptionLoading } = subscriptionQuery;

  // Fetch plan catalog to get tier_name
  const planCatalogQuery = useQuery({
    queryKey: ["plan-catalog", subscription?.plan_id],
    queryFn: async () => {
      if (!subscription?.plan_id) return null;
      const { fetchPlanTier } = await import("@/lib/api/plans");
      return await fetchPlanTier(subscription.plan_id);
    },
    enabled: !!subscription?.plan_id,
    staleTime: 300000,
  });
  const { data: planCatalog } = planCatalogQuery;

  const entitlementsQuery = useQuery({
    queryKey: ["entitlements", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];
      return await getTenantEntitlements(profile.tenant_id);
    },
    enabled: !!profile?.tenant_id,
    staleTime: 300000,
  });
  const { data: entitlements, isLoading: entitlementsLoading } = entitlementsQuery;

  const hasFeature = useCallback(async (featureKey: string): Promise<boolean> => {
    if (!profile?.tenant_id) return false;
    return await hasFeatureAccess(profile.tenant_id, featureKey);
  }, [profile?.tenant_id]);

  const getLimit = useCallback(async (featureKey: string): Promise<number | null> => {
    if (!profile?.tenant_id) return null;
    return await getFeatureLimit(profile.tenant_id, featureKey);
  }, [profile?.tenant_id]);

  const checkAccess = useCallback(async (featureKey: string, requestedAction?: string) => {
    if (!profile?.tenant_id) {
      return { allowed: false, reason: "No tenant" };
    }
    return await checkFeatureAccess(
      profile.tenant_id,
      user?.id || null,
      featureKey,
      requestedAction
    );
  }, [profile?.tenant_id, user?.id]);

  const hasPlan = (plan: "free" | "pro" | "premium"): boolean => {
    if (!subscription || !planCatalog) return false;

    const tierName = planCatalog.tier_name?.toLowerCase() || "";

    // Map tier names to plan types
    const planMapping: Record<"free" | "pro" | "premium", string[]> = {
      free: ["free", "basic", "starter"],
      pro: ["pro", "professional", "standard", "growth"],
      premium: ["premium", "enterprise", "advanced", "custom"],
    };

    const allowedTiers = planMapping[plan] || [];
    return allowedTiers.some((tier) => tierName.includes(tier));
  };

  return {
    subscription,
    planCatalog,
    entitlements: entitlements || [],
    isLoading:
      (subscriptionLoading ||
        entitlementsLoading ||
        (!!subscription?.plan_id && planCatalogQuery.isLoading)) &&
      !!profile?.tenant_id,
    isError:
      subscriptionQuery.isError || planCatalogQuery.isError || entitlementsQuery.isError,
    isKnown:
      subscriptionQuery.isSuccess &&
      entitlementsQuery.isSuccess &&
      (!subscription?.plan_id || planCatalogQuery.isSuccess),
    error:
      subscriptionQuery.error || planCatalogQuery.error || entitlementsQuery.error,
    refetch: async () => {
      await Promise.all([
        subscriptionQuery.refetch(),
        planCatalogQuery.refetch(),
        entitlementsQuery.refetch(),
      ]);
    },
    hasFeature,
    getLimit,
    checkAccess,
    hasPlan,
  };
}
