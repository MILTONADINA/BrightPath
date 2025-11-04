import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client.ts";
import { useAuth } from "@/contexts/AuthContext";
import { Database } from "@/integrations/supabase/types";
import React from "react";

type TenantTier = Database["public"]["Enums"]["tenant_tier"];
type FeatureFlag = Database["public"]["Tables"]["feature_flags"]["Row"];

// Feature tier requirements mapping
const FEATURE_TIERS: Record<string, TenantTier> = {
  // Free tier features
  exams: "free",
  fees: "free",
  
  // Silver tier features
  "payments.mobile": "silver",
  timetable: "silver",
  
  // Gold tier features
  assignments: "gold",
  library: "gold",
  offline: "gold",
  
  // Platinum tier features
  "analytics.advanced": "platinum",
  "credentials.digital": "platinum",
  "messaging.whatsapp": "platinum",
  
  // Diamond tier features
  admissions: "diamond",
  alumni: "diamond",
  multi_school: "diamond",
  "integrations.hub": "diamond",
  white_label: "diamond",
};

// Tier hierarchy for comparison
const TIER_HIERARCHY: Record<TenantTier, number> = {
  free: 0,
  silver: 1,
  gold: 2,
  platinum: 3,
  diamond: 4,
  custom: 5, // Custom has access to everything
};

/**
 * Hook to check feature flags and subscription tier
 */
export function useFeatureFlags() {
  const { profile } = useAuth();

  // Fetch tenant information
  const { data: tenant, isLoading: tenantLoading } = useQuery({
    queryKey: ["tenant", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return null;

      const { data, error } = await supabase
        .from("tenants")
        .select(`
          id,
          name,
          tier,
          active,
          trial_ends_at,
          billing_cycle,
          created_at
        `)
        .eq("id", profile.tenant_id)
        .maybeSingle();

      if (error) throw error;
      if (!data) throw new Error("Tenant subscription not found");
      return data;
    },
    enabled: !!profile?.tenant_id,
  });

  // Fetch all feature flags
  const { data: featureFlags, isLoading: flagsLoading } = useQuery({
    queryKey: ["feature_flags"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("feature_flags")
        .select(`
          id,
          name,
          description,
          tier_required,
          created_at
        `)
        .limit(100);

      if (error) throw error;
      return data;
    },
  });

  /**
   * Check if a feature is enabled for the current tenant
   * @param featureName - Name of the feature to check
   * @returns boolean - true if feature is enabled
   */
  const hasFeature = (featureName: string): boolean => {
    if (!tenant || !featureFlags) return false;

    // Find the feature flag
    const flag = featureFlags.find((f) => f.name === featureName);
    if (!flag) {
      // If no flag defined, check against known feature tiers
      const requiredTier = FEATURE_TIERS[featureName];
      if (!requiredTier) return true; // Unknown features default to enabled
      
      return TIER_HIERARCHY[tenant.tier] >= TIER_HIERARCHY[requiredTier];
    }

    // Compare tenant tier with required tier
    return TIER_HIERARCHY[tenant.tier] >= TIER_HIERARCHY[flag.tier_required];
  };

  /**
   * Get all enabled features for current tenant
   */
  const getEnabledFeatures = (): string[] => {
    if (!tenant || !featureFlags) return [];

    return featureFlags
      .filter((flag) => TIER_HIERARCHY[tenant.tier] >= TIER_HIERARCHY[flag.tier_required])
      .map((flag) => flag.name);
  };

  /**
   * Get tenant tier information
   */
  const getTierInfo = () => {
    if (!tenant) return null;

    return {
      tier: tenant.tier,
      tierLevel: TIER_HIERARCHY[tenant.tier],
      isActive: tenant.active,
      trialEndsAt: tenant.trial_ends_at,
      billingCycle: tenant.billing_cycle,
    };
  };

  /**
   * Check if tenant is on trial
   */
  const isOnTrial = (): boolean => {
    if (!tenant?.trial_ends_at) return false;
    return new Date(tenant.trial_ends_at) > new Date();
  };

  /**
   * Get days remaining in trial
   */
  const getTrialDaysRemaining = (): number | null => {
    if (!tenant?.trial_ends_at) return null;
    
    const trialEnd = new Date(tenant.trial_ends_at);
    const now = new Date();
    const diffTime = trialEnd.getTime() - now.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    
    return diffDays > 0 ? diffDays : 0;
  };

  return {
    tenant,
    featureFlags,
    isLoading: tenantLoading || flagsLoading,
    hasFeature,
    getEnabledFeatures,
    getTierInfo,
    isOnTrial,
    getTrialDaysRemaining,
  };
}

/**
 * Component wrapper to conditionally render based on feature flag
 * Usage: <FeatureGate feature="payments.mobile">...</FeatureGate>
 */
export function FeatureGate({ 
  feature, 
  children, 
  fallback = null 
}: { 
  feature: string; 
  children: React.ReactNode; 
  fallback?: React.ReactNode;
}) {
  const { hasFeature, isLoading } = useFeatureFlags();

  if (isLoading) return null;
  
  return hasFeature(feature) ? children : fallback;
}
