/**
 * Entitlements Middleware
 * Enforces plan-based feature access in API calls
 */

import { hasFeatureAccess, getFeatureLimit, checkFeatureAccess } from "@/lib/entitlements/entitlementsService";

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
    const hasAccess = await hasFeatureAccess(tenantId, featureKey);

    if (!hasAccess) {
      const error: EntitlementError = {
        code: "ENTITLEMENT_REQUIRED",
        message: `Your current plan does not include access to ${featureKey}. Please upgrade to continue.`,
        featureKey,
        currentPlan: "unknown", // Can be enhanced to fetch actual plan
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
    featureKey: string,
    currentUsage: number
  ): Promise<void> {
    const limit = await getFeatureLimit(tenantId, featureKey);

    // null = unlimited
    if (limit === null) {
      return;
    }

    if (currentUsage >= limit) {
      const error: EntitlementError = {
        code: "ENTITLEMENT_REQUIRED",
        message: `Usage limit exceeded for ${featureKey}. Current: ${currentUsage}, Limit: ${limit}`,
        featureKey,
        currentPlan: "unknown",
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
      const hasAccess = await hasFeatureAccess(tenantId, featureKey);
      return { enabled: hasAccess };
    } catch (error) {
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error("Error checking feature status:", error);
      return { enabled: false, reason: "Error checking entitlements" };
    }
  }

  /**
   * Check feature access with full result (non-throwing)
   */
  static async checkAccess(
    tenantId: string,
    userId: string | null,
    featureKey: string,
    requestedAction?: string
  ) {
    return checkFeatureAccess(tenantId, userId, featureKey, requestedAction);
  }
}
