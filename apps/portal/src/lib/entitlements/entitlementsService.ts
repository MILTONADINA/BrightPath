/**
 * Entitlements Service (V3)
 * Unified service using Feature Registry and Plan Matrix
 * Migrated to use backend API instead of direct Supabase calls
 */

import { backendApi } from "@/lib/api/backendApi";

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
 * Get all entitlements for a tenant (plan + addons).
 *
 * INV-TRUTH-001. This resolves ONLY with what the entitlements service actually
 * said. It used to answer a failed `GET /entitlements/tenant/:id` with a
 * hard-coded five-feature array (student_management / academics / finance /
 * communication / reports, every one `is_enabled: true` and `limit_value: null`
 * = unlimited). That is invented plan data: /admin/entitlements rendered it as
 * the tenant's real entitlements — five rows with an infinity limit — for a
 * tenant whose plan may grant none of them, and `getFeatureLimit` below turned
 * the same fabrication into "unlimited" so `requireWithinLimit` waved every
 * quota through.
 *
 * An outage is not a plan. The failure is propagated so each caller can fail
 * closed in the way that suits it: the middleware answers
 * `{ enabled: false, reason: 'Error checking entitlements' }`, FeatureGuard sets
 * `canAccess = false`, and a page shows an error state instead of a plan the
 * tenant does not have.
 */
export async function getTenantEntitlements(tenantId: string): Promise<Entitlement[]> {
  const { data } = await backendApi.get<Entitlement[]>(`/entitlements/tenant/${tenantId}`);
  return data || [];
}

/**
 * Check if tenant has access to a specific feature.
 *
 * Propagates an entitlements-service failure rather than answering `false`,
 * which would be indistinguishable from "your plan does not include this".
 * Callers that must not throw (EntitlementsMiddleware.getFeatureStatus,
 * FeatureGuard) already catch and deny.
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
 * Get feature limit value (null = unlimited).
 *
 * `null` means the plan says unlimited. A failed lookup must therefore NOT
 * resolve — returning null there granted an unlimited quota off the back of an
 * outage (EntitlementsMiddleware.requireWithinLimit returns early on null).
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
  _tenantId: string,
  _userId: string | null,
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
  let hasAccess: boolean;
  try {
    hasAccess = await hasFeatureAccess(tenantId, featureKey);
  } catch (error) {
    // Fail closed, and say which of the two it is. "We could not check" is not
    // "your plan excludes this", and it is certainly not "go ahead".
    const { prodConsole } = await import("@/lib/production-logger");
    prodConsole.error('Entitlement check failed; denying access:', error);
    return {
      allowed: false,
      reason: 'Your plan entitlements could not be verified right now. Please retry in a moment.',
      denialCode: 'permission_denied',
      featureId: featureKey,
    };
  }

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
