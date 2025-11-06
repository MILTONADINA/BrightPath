/**
 * Plan Gating & Entitlements Hook
 * Checks feature access based on tenant's active plan
 */

import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client.ts";
import { useAuth } from "@/contexts/AuthContext";

export interface PlanEntitlement {
  feature_key: string;
  limit_value: number | null;
  is_enabled: boolean;
}

export interface TenantPlan {
  id: string;
  tenant_id: string;
  plan_tier: string;
  status: string;
  started_at: string;
  expires_at: string | null;
  billing_cycle: string;
}

export function useTenantPlan() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["tenant-plan", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return null;

      const { data, error } = await supabase
        .from("tenant_plans")
        .select("id, tenant_id, plan_tier, status, started_at, expires_at, billing_cycle")
        .eq("tenant_id", profile.tenant_id)
        .eq("status", "active")
        .order("started_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (error) throw error;
      return data as TenantPlan | null;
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

      const { data, error } = await supabase.rpc(
        "get_tenant_entitlements" as unknown,
        {
          p_tenant_id: profile.tenant_id,
        }
      );

      if (error) throw error;
      return (data || []) as PlanEntitlement[];
    },
    enabled: !!profile?.tenant_id,
    staleTime: 5 * 60 * 1000,
  });
}

export function useFeatureAccess(featureKey: string) {
  const { data: entitlements } = useEntitlements();

  const entitlement = entitlements?.find((e) => e.feature_key === featureKey);

  return {
    isEnabled: entitlement?.is_enabled ?? false,
    limit: entitlement?.limit_value ?? null,
    hasAccess: entitlement?.is_enabled ?? false,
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
      const { data, error } = await supabase
        .from("plan_definitions")
        .select("*")
        .order("monthly_price", { ascending: true });

      if (error) throw error;
      return data;
    },
    staleTime: 10 * 60 * 1000, // 10 minutes
  });
}
