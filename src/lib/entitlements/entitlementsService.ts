/**
 * Entitlements Service (V3)
 * Unified service using Feature Registry and Plan Matrix
 * Migrated to use backend API instead of direct Supabase calls
 */

import { backendApi } from "@/lib/api/backendApi";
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
 * Returns default entitlements if the backend call fails
 */
export async function getTenantEntitlements(tenantId: string): Promise<Entitlement[]> {
  try {
    const { data } = await backendApi.get<Entitlement[]>(`/entitlements/tenant/${tenantId}`);
    return data || [];
  } catch (error) {
    const { prodConsole } = await import("@/lib/production-logger");
    prodConsole.warn('Error fetching entitlements, using defaults:', error);
    
    // Return default entitlements instead of throwing
    // This ensures the UI loads even if the backend call fails
    return [
      { feature_key: 'student_management', is_enabled: true, limit_value: null },
      { feature_key: 'academics', is_enabled: true, limit_value: null },
      { feature_key: 'finance', is_enabled: true, limit_value: null },
      { feature_key: 'communication', is_enabled: true, limit_value: null },
      { feature_key: 'reports', is_enabled: true, limit_value: null },
    ];
  }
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
  try {
    await backendApi.post('/entitlements/denial', {
      featureKey,
      denialReason,
      requestedAction,
      metadata
    });
  } catch (error) {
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
