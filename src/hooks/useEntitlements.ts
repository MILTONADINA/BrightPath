import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { EntitlementsService } from "@/lib/entitlements/EntitlementsService";

export function useEntitlements() {
  const { profile } = useAuth();

  const { data: planInfo, isLoading } = useQuery({
    queryKey: ["entitlements", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return null;
      return await EntitlementsService.getTenantPlan(profile.tenant_id);
    },
    enabled: !!profile?.tenant_id,
    staleTime: 300000, // 5 minutes
  });

  const hasFeature = async (featureKey: string): Promise<boolean> => {
    if (!profile?.tenant_id) return false;
    return await EntitlementsService.hasFeature(profile.tenant_id, featureKey);
  };

  const getFeatureLevel = async (featureKey: string): Promise<string | null> => {
    if (!profile?.tenant_id) return null;
    return await EntitlementsService.getFeatureLevel(profile.tenant_id, featureKey);
  };

  const getFeatureCapabilities = async (featureKey: string, level: string): Promise<string[]> => {
    return await EntitlementsService.getFeatureCapabilities(featureKey, level);
  };

  const getLimit = async (paramKey: string): Promise<number | null> => {
    if (!profile?.tenant_id) return null;
    return await EntitlementsService.getLimit(profile.tenant_id, paramKey);
  };

  const canPerformAction = async (paramKey: string, currentUsage: number) => {
    if (!profile?.tenant_id) return { allowed: false, reason: "No tenant" };
    return await EntitlementsService.canPerformAction(
      profile.tenant_id,
      paramKey,
      currentUsage
    );
  };

  return {
    planInfo,
    isLoading,
    hasFeature,
    getFeatureLevel,
    getFeatureCapabilities,
    getLimit,
    canPerformAction,
  };
}
