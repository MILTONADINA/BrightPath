/**
 * Entitlements Hook (V2)
 * Unified hook for feature access and quota management
 */

import { useQuery } from "@tanstack/react-query";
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

  const { data: subscription, isLoading: subscriptionLoading } = useQuery({
    queryKey: ["tenant-subscription", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return null;
      return await getTenantSubscription(profile.tenant_id);
    },
    enabled: !!profile?.tenant_id,
    staleTime: 300000, // 5 minutes
  });

  // Fetch plan catalog to get tier_name
  const { data: planCatalog } = useQuery({
    queryKey: ["plan-catalog", subscription?.plan_id],
    queryFn: async () => {
      if (!subscription?.plan_id) return null;
      const { supabase } = await import("@/integrations/supabase/client");
      const { data, error } = await supabase
        .from("plan_catalog")
        .select("tier_name")
        .eq("id", subscription.plan_id)
        .maybeSingle();
      if (error) throw error;
      return data as { tier_name: string } | null;
    },
    enabled: !!subscription?.plan_id,
    staleTime: 300000,
  });

  const { data: entitlements, isLoading: entitlementsLoading } = useQuery({
    queryKey: ["entitlements", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];
      return await getTenantEntitlements(profile.tenant_id);
    },
    enabled: !!profile?.tenant_id,
    staleTime: 300000,
  });

  const hasFeature = async (featureKey: string): Promise<boolean> => {
    if (!profile?.tenant_id) return false;
    return await hasFeatureAccess(profile.tenant_id, featureKey);
  };

  const getLimit = async (featureKey: string): Promise<number | null> => {
    if (!profile?.tenant_id) return null;
    return await getFeatureLimit(profile.tenant_id, featureKey);
  };

  const checkAccess = async (featureKey: string, requestedAction?: string) => {
    if (!profile?.tenant_id) {
      return { allowed: false, reason: "No tenant" };
    }
    return await checkFeatureAccess(
      profile.tenant_id,
      user?.id || null,
      featureKey,
      requestedAction
    );
  };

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
      (subscriptionLoading || entitlementsLoading) && !!profile?.tenant_id,
    hasFeature,
    getLimit,
    checkAccess,
    hasPlan,
  };
}
