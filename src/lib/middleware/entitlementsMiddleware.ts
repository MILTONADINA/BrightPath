/**
 * Entitlements Middleware
 * Enforces plan-based feature access in API calls
 */

import { EntitlementsService } from "@/lib/entitlements/EntitlementsService";

export interface EntitlementError {
  code: "ENTITLEMENT_REQUIRED";
  message: string;
  featureKey: string;
  currentPlan: string;
  requiredPlan?: string;
}

export class EntitlementsMiddleware {
  /**
   * Check if tenant has access to a feature
   * Throws EntitlementError if not
   */
  static async requireFeature(
    tenantId: string,
    featureKey: string
  ): Promise<void> {
    const hasAccess = await EntitlementsService.hasFeature(tenantId, featureKey);
    
    if (!hasAccess) {
      const plan = await EntitlementsService.getTenantPlan(tenantId);
      const error: EntitlementError = {
        code: "ENTITLEMENT_REQUIRED",
        message: `Your current plan does not include access to ${featureKey}. Please upgrade to continue.`,
        featureKey,
        currentPlan: plan?.tier || "unknown",
      };
      throw error;
    }
  }

  /**
   * Check if tenant is within usage limit
   * Throws EntitlementError if limit exceeded
   */
  static async requireWithinLimit(
    tenantId: string,
    paramKey: string,
    currentUsage: number
  ): Promise<void> {
    const result = await EntitlementsService.canPerformAction(
      tenantId,
      paramKey,
      currentUsage
    );

    if (!result.allowed) {
      const plan = await EntitlementsService.getTenantPlan(tenantId);
      const error: EntitlementError = {
        code: "ENTITLEMENT_REQUIRED",
        message: result.reason || "Usage limit exceeded",
        featureKey: paramKey,
        currentPlan: plan?.tier || "unknown",
      };
      throw error;
    }
  }

  /**
   * Get feature status for UI (non-throwing)
   */
  static async getFeatureStatus(
    tenantId: string,
    featureKey: string
  ): Promise<{ enabled: boolean; reason?: string }> {
    try {
      const hasAccess = await EntitlementsService.hasFeature(tenantId, featureKey);
      return { enabled: hasAccess };
    } catch (error) {
      console.error("Error checking feature status:", error);
      return { enabled: false, reason: "Error checking entitlements" };
    }
  }
}
