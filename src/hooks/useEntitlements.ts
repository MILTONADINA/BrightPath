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

  return {
    subscription,
    entitlements: entitlements || [],
    isLoading: subscriptionLoading || entitlementsLoading,
    hasFeature,
    getLimit,
    checkAccess,
  };
}
