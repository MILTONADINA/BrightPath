/**
 * Entitlements Service (V3)
 * Unified service using Feature Registry and Plan Matrix
 */

import { supabase } from "@/integrations/supabase/client";
import { getFeature, isFeatureAllowedForRole, type AppRole } from "@/lib/features/featureRegistry";
import { getPlan, isPlanFeatureIncluded, type PlanCode } from "@/lib/features/planMatrix";
import { checkQuota, type QuotaCheckResult } from "@/lib/features/usageTracking";

export interface Entitlement {
  feature_key: string;
  is_enabled: boolean;
  limit_value: number | null;
}

export interface EntitlementCheckResult {
  allowed: boolean;
  reason?: string;
  denialCode?: 'not_in_plan' | 'plan_limit_reached' | 'quota_exceeded' | 'permission_denied' | 'role_denied';
  featureId?: string;
  planCode?: string;
  currentUsage?: number;
  limit?: number;
}

/**
 * Get all entitlements for a tenant (plan + addons)
 * Returns default entitlements if the database function doesn't exist
 */
export async function getTenantEntitlements(tenantId: string): Promise<Entitlement[]> {
  const { data, error } = await supabase.rpc("get_tenant_entitlements_v2", {
    p_tenant_id: tenantId
  });

  if (error) {
    const { prodConsole } = await import("@/lib/production-logger");
    prodConsole.warn('Error fetching entitlements, using defaults:', error.message);
    
    // Return default entitlements instead of throwing
    // This ensures the UI loads even if the database function doesn't exist
    return [
      { feature_key: 'student_management', is_enabled: true, limit_value: null },
      { feature_key: 'academics', is_enabled: true, limit_value: null },
      { feature_key: 'finance', is_enabled: true, limit_value: null },
      { feature_key: 'communication', is_enabled: true, limit_value: null },
      { feature_key: 'reports', is_enabled: true, limit_value: null },
    ];
  }

  return data || [];
}

/**
 * Check if tenant has access to a specific feature
 */
export async function hasFeatureAccess(
  tenantId: string,
  featureKey: string
): Promise<boolean> {
  const entitlements = await getTenantEntitlements(tenantId);
  const entitlement = entitlements.find(e => e.feature_key === featureKey);
  return entitlement?.is_enabled ?? false;
}

/**
 * Get feature limit value (null = unlimited)
 */
export async function getFeatureLimit(
  tenantId: string,
  featureKey: string
): Promise<number | null> {
  const entitlements = await getTenantEntitlements(tenantId);
  const entitlement = entitlements.find(e => e.feature_key === featureKey);
  return entitlement?.limit_value ?? null;
}

/**
 * Log an entitlement denial for analytics
 */
export async function logEntitlementDenial(
  tenantId: string,
  userId: string | null,
  featureKey: string,
  denialReason: string,
  requestedAction?: string,
  metadata?: Record<string, unknown>
): Promise<void> {
  const { error } = await supabase
    .from("entitlement_denials")
    .insert({
      tenant_id: tenantId,
      user_id: userId,
      feature_key: featureKey,
      denial_reason: denialReason,
      requested_action: requestedAction,
      metadata: metadata || {}
    });

  if (error) {
    const { prodConsole } = await import("@/lib/production-logger");
    prodConsole.error('Error logging entitlement denial:', error);
  }
}

/**
 * Check feature access and log denial if not allowed
 */
export async function checkFeatureAccess(
  tenantId: string,
  userId: string | null,
  featureKey: string,
  requestedAction?: string
): Promise<EntitlementCheckResult> {
  const hasAccess = await hasFeatureAccess(tenantId, featureKey);

  if (!hasAccess) {
    await logEntitlementDenial(
      tenantId,
      userId,
      featureKey,
      'plan_limit',
      requestedAction,
      { feature_key: featureKey }
    );

    return {
      allowed: false,
      reason: `Your current plan does not include ${featureKey}. Please upgrade to access this feature.`,
      denialCode: 'plan_limit_reached'
    };
  }

  return { allowed: true };
}
