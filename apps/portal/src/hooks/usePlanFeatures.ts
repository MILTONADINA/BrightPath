import { useQuery } from "@tanstack/react-query";
import * as financialApi from "@/lib/api/financial";
import { useAuth } from "@/contexts/AuthContext";

// Re-export types from API
export type { PlanInstance, TenantFeatureOverride } from "@/lib/api/financial";

type PlanFeatures = {
  features: Record<string, boolean>;
  parameters: Record<string, number>;
};

interface TemplateSnapshot {
  features?: Record<string, boolean>;
  parameters?: Record<string, number>;
}

export function usePlanFeatures() {
  const { profile } = useAuth();

  const { data: planInstance, isLoading } = useQuery({
    queryKey: ["tenant-plan", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return null;
      return financialApi.fetchPlanInstance(profile.tenant_id);
    },
    enabled: !!profile?.tenant_id,
  });

  // Fetch overrides
  const { data: overrides } = useQuery({
    queryKey: ["tenant-overrides", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];
      return financialApi.fetchTenantFeatureOverrides(profile.tenant_id);
    },
    enabled: !!profile?.tenant_id,
  });

  // Compute effective features
  const getEffectiveFeatures = (): PlanFeatures => {
    const snapshot = planInstance?.template_snapshot as TemplateSnapshot | undefined;
    const features = snapshot?.features || {};
    const parameters = snapshot?.parameters || {};

    // Apply overrides
    overrides?.forEach((override) => {
      if (override.feature_key) {
        features[override.feature_key] = override.enabled;
        if (override.parameter_value) {
          Object.assign(parameters, override.parameter_value);
        }
      }
    });

    return { features, parameters };
  };

  const effectiveConfig = getEffectiveFeatures();

  const hasFeature = (featureKey: string): boolean => {
    return effectiveConfig.features[featureKey] === true;
  };

  const getParameter = (paramKey: string): number => {
    return effectiveConfig.parameters[paramKey] || 0;
  };

  const isWithinLimit = (paramKey: string, currentUsage: number): boolean => {
    const limit = getParameter(paramKey);
    if (!limit) return true; // No limit means unlimited
    return currentUsage < limit;
  };

  const canPerformAction = (paramKey: string, currentUsage: number): { allowed: boolean; reason?: string } => {
    const limit = getParameter(paramKey);
    if (!limit) return { allowed: true };
    
    if (currentUsage >= limit) {
      return { 
        allowed: false, 
        reason: `You've reached your ${paramKey.replace(/_/g, ' ')} limit of ${limit}. Please upgrade your plan.` 
      };
    }
    
    return { allowed: true };
  };

  return {
    planInstance,
    isLoading,
    hasFeature,
    getParameter,
    isWithinLimit,
    canPerformAction,
    effectiveFeatures: effectiveConfig.features,
    effectiveParameters: effectiveConfig.parameters,
  };
}
