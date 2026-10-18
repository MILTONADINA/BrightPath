import { useQuery } from "@tanstack/react-query";
import { fetchTenantEntitlements, type PlanEntitlement } from "@/lib/api/tenant";
import { useAuth } from "@/contexts/AuthContext";

export type { PlanEntitlement } from "@/lib/api/tenant";

type PlanFeatures = {
  features: Record<string, boolean>;
  parameters: Record<string, number>;
};

function resolvePlanFeatures(entitlements: PlanEntitlement[]): PlanFeatures {
  const features: Record<string, boolean> = {};
  const parameters: Record<string, number> = {};
  for (const entitlement of entitlements) {
    features[entitlement.feature_key] = entitlement.is_enabled;
    if (typeof entitlement.limit_value === "number" && Number.isFinite(entitlement.limit_value)) {
      parameters[entitlement.feature_key] = entitlement.limit_value;
    }
  }
  return { features, parameters };
}

export function usePlanFeatures() {
  const { profile } = useAuth();
  const { data: entitlements = [], isLoading } = useQuery({
    queryKey: ["tenant-entitlements", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];
      // INV-TRUTH-002 / INV-CONTRACT-004: quota limits come from the real,
      // JWT-scoped endpoint. The former calls named two nonexistent API exports,
      // so every supposedly measured limit failed before a request was issued.
      return fetchTenantEntitlements();
    },
    enabled: !!profile?.tenant_id,
  });

  const effectiveConfig = resolvePlanFeatures(entitlements);
  const getParameter = (paramKey: string): number => effectiveConfig.parameters[paramKey] ?? 0;
  const isWithinLimit = (paramKey: string, currentUsage: number): boolean => {
    const limit = getParameter(paramKey);
    return !limit || currentUsage < limit;
  };
  const canPerformAction = (
    paramKey: string,
    currentUsage: number,
  ): { allowed: boolean; reason?: string } => {
    const limit = getParameter(paramKey);
    if (!limit || currentUsage < limit) return { allowed: true };
    return {
      allowed: false,
      reason: `You've reached your ${paramKey.replace(/_/g, " ")} limit of ${limit}. Please upgrade your plan.`,
    };
  };

  return {
    entitlements,
    isLoading,
    hasFeature: (featureKey: string) => effectiveConfig.features[featureKey] === true,
    getParameter,
    isWithinLimit,
    canPerformAction,
    effectiveFeatures: effectiveConfig.features,
    effectiveParameters: effectiveConfig.parameters,
  };
}
