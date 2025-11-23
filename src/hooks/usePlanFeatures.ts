import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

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
      const { data, error } = await supabase
        .from("plan_instances")
        .select(`
          id,
          tenant_id,
          organization_id,
          template_id,
          template_snapshot,
          status,
          effective_date,
          end_date,
          cadence,
          monthly_price,
          annual_price,
          created_at,
          updated_at
        `)
        .eq("tenant_id", profile?.tenant_id as string)
        .eq("status", "active")
        .maybeSingle();

      if (error) throw error;
      return data;
    },
    enabled: !!profile?.tenant_id,
  });

  // Fetch overrides
  const { data: overrides } = useQuery({
    queryKey: ["tenant-overrides", profile?.tenant_id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("tenant_feature_overrides")
        .select(`
          id,
          tenant_id,
          feature_key,
          enabled,
          parameter_value,
          created_at,
          updated_at
        `)
        .eq("tenant_id", profile?.tenant_id as string)
        .limit(100);

      if (error) throw error;
      return data;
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
