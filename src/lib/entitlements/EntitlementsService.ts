/**
 * EntitlementsService
 * Plan-based feature gating and limits enforcement
 * Checks what a tenant can do based on their active plan
 */

import { supabase } from "@/integrations/supabase/client";

export interface Entitlement {
  feature_key: string;
  is_enabled: boolean;
  limit_value: number | null;
}

export interface PlanInfo {
  plan_id: string;
  name: string;
  tier: string;
  features: Record<string, boolean>;
  parameters: Record<string, number | null>;
}

class EntitlementsServiceClass {
  private cache: Map<string, { data: PlanInfo; expiresAt: number }> = new Map();
  private cacheTTL = 300000; // 5 minutes

  /**
   * Get active plan for a tenant
   */
  async getTenantPlan(tenantId: string): Promise<PlanInfo | null> {
    // Check cache
    const cached = this.cache.get(tenantId);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.data;
    }

    try {
      // Get tenant's active plan instance
      // @ts-ignore - platform schema
      const { data: instance, error: instanceError } = await (supabase as any)
        .from("plan_instances")
        .select("template_id, template_snapshot")
        .eq("tenant_id", tenantId)
        .eq("status", "active")
        .maybeSingle();

      if (instanceError || !instance) {
        console.error("Error fetching plan instance:", instanceError);
        return null;
      }

      // Extract plan info from snapshot
      const snapshot = instance.template_snapshot as any;
      const planInfo: PlanInfo = {
        plan_id: instance.template_id,
        name: snapshot.name || "Unknown",
        tier: snapshot.tier || "free",
        features: snapshot.features || {},
        parameters: snapshot.parameters || {},
      };

      // Cache it
      this.cache.set(tenantId, {
        data: planInfo,
        expiresAt: Date.now() + this.cacheTTL,
      });

      return planInfo;
    } catch (error) {
      console.error("Error getting tenant plan:", error);
      return null;
    }
  }

  /**
   * Check if tenant has a feature enabled
   */
  async hasFeature(tenantId: string, featureKey: string): Promise<boolean> {
    const plan = await this.getTenantPlan(tenantId);
    if (!plan) return false;

    // Check feature overrides first
    try {
      // @ts-ignore - table exists
      const { data: override } = await (supabase as any)
        .from("tenant_feature_overrides")
        .select("enabled")
        .eq("tenant_id", tenantId)
        .eq("feature_key", featureKey)
        .maybeSingle();

      if (override) {
        return override.enabled === true;
      }
    } catch (error) {
      console.error("Error checking override:", error);
    }

    // Fallback to plan features
    return plan.features[featureKey] === true;
  }

  /**
   * Get parameter limit for a feature
   */
  async getLimit(tenantId: string, paramKey: string): Promise<number | null> {
    const plan = await this.getTenantPlan(tenantId);
    if (!plan) return null;

    // Check overrides first
    try {
      // @ts-ignore
      const { data: override } = await (supabase as any)
        .from("tenant_feature_overrides")
        .select("parameter_value")
        .eq("tenant_id", tenantId)
        .eq("feature_key", paramKey)
        .maybeSingle();

      if (override?.parameter_value) {
        return override.parameter_value[paramKey] || null;
      }
    } catch (error) {
      console.error("Error checking limit override:", error);
    }

    // Fallback to plan parameters
    const limit = plan.parameters[paramKey];
    return limit === undefined ? null : limit;
  }

  /**
   * Check if action is allowed based on current usage
   */
  async canPerformAction(
    tenantId: string,
    paramKey: string,
    currentUsage: number
  ): Promise<{ allowed: boolean; reason?: string; limit?: number }> {
    const limit = await this.getLimit(tenantId, paramKey);

    // No limit = unlimited
    if (limit === null) {
      return { allowed: true };
    }

    // Check if under limit
    if (currentUsage >= limit) {
      return {
        allowed: false,
        reason: `You've reached your ${paramKey.replace(/_/g, " ")} limit of ${limit}. Please upgrade your plan.`,
        limit,
      };
    }

    return { allowed: true, limit };
  }

  /**
   * Clear cache
   */
  clearCache(tenantId?: string): void {
    if (tenantId) {
      this.cache.delete(tenantId);
    } else {
      this.cache.clear();
    }
  }
}

export const EntitlementsService = new EntitlementsServiceClass();
