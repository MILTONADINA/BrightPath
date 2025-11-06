/**
 * useFeatureGate Hook
 * Programmatic access to feature gating logic
 */

import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client.ts";
import { getFeature, isFeatureAllowedForRole, type AppRole } from "@/lib/features/featureRegistry";
import { isPlanFeatureIncluded, type PlanCode } from "@/lib/features/planMatrix";
import { checkQuota } from "@/lib/features/usageTracking";

export interface FeatureAccessResult {
  allowed: boolean;
  loading: boolean;
  reason?: string;
  denialType?: "not_in_plan" | "role_denied" | "quota_exceeded";
}

export function useFeatureGate(
  featureId: string,
  checkUsage: boolean = false,
  currentUsage: number = 0
): FeatureAccessResult {
  const { profile } = useAuth();
  const { data: tenantPlan } = useTenantPlan();
  const [result, setResult] = useState<FeatureAccessResult>({
    allowed: false,
    loading: true,
  });

  useEffect(() => {
    async function checkAccess() {
      if (!profile) {
        setResult({
          allowed: false,
          loading: false,
          reason: "Not authenticated",
        });
        return;
      }

      try {
        // Get feature definition
        const feature = getFeature(featureId);
        if (!feature) {
          setResult({
            allowed: false,
            loading: false,
            reason: "Feature not found",
            denialType: "not_in_plan",
          });
          return;
        }

        // Check role
        const { data: roles } = await supabase
          .from("user_roles")
          .select("role")
          .eq("user_id", profile.id);

        const userRole = roles?.[0]?.role as AppRole | undefined;
        if (!userRole || !isFeatureAllowedForRole(featureId, userRole)) {
          setResult({
            allowed: false,
            loading: false,
            reason: `Role ${userRole} not permitted`,
            denialType: "role_denied",
          });
          return;
        }

        // Check plan from database
        const planTier = tenantPlan?.plan_tier as PlanCode | undefined;
        if (!planTier) {
          setResult({
            allowed: false,
            loading: false,
            reason: "No active plan found",
            denialType: "not_in_plan",
          });
          return;
        }
        if (!isPlanFeatureIncluded(planTier, featureId)) {
          setResult({
            allowed: false,
            loading: false,
            reason: "Feature not in plan",
            denialType: "not_in_plan",
          });
          return;
        }

        // Check quota
        if (checkUsage && profile.tenant_id) {
          const quotaResult = await checkQuota(
            profile.tenant_id,
            featureId,
            planTier,
            currentUsage
          );

          if (!quotaResult.allowed) {
            setResult({
              allowed: false,
              loading: false,
              reason: quotaResult.reason,
              denialType: "quota_exceeded",
            });
            return;
          }
        }

        // All checks passed
        setResult({
          allowed: true,
          loading: false,
        });
      } catch (error) {
        const { prodConsole } = await import("@/lib/production-logger");
        prodConsole.error("Error checking feature access:", error);
        setResult({
          allowed: false,
          loading: false,
          reason: "Error checking access",
        });
      }
    }

    checkAccess();
  }, [featureId, profile, tenantPlan, checkUsage, currentUsage]);

  return result;
}

// Convenience hook for multiple features
export function useMultipleFeatureGates(featureIds: string[]): Record<string, boolean> {
  const { profile } = useAuth();
  const { data: tenantPlan } = useTenantPlan();
  const [results, setResults] = useState<Record<string, boolean>>({});

  useEffect(() => {
    async function checkAll() {
      if (!profile) return;

      const checks = await Promise.all(
        featureIds.map(async (id) => {
          const feature = getFeature(id);
          if (!feature) return [id, false];

          const { data: roles } = await supabase
            .from("user_roles")
            .select("role")
            .eq("user_id", profile.id);

          const userRole = roles?.[0]?.role as AppRole | undefined;
          if (!userRole || !isFeatureAllowedForRole(id, userRole)) {
            return [id, false];
          }

          // Get plan from database
          const planTier = tenantPlan?.plan_tier as PlanCode | undefined;
          if (!planTier) return [id, false];
          return [id, isPlanFeatureIncluded(planTier, id)];
        })
      );

      setResults(Object.fromEntries(checks));
    }

    checkAll();
  }, [featureIds, profile, tenantPlan]);

  return results;
}
