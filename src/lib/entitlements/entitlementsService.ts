/**
 * Entitlements Service
 * Core service for checking feature access and entitlements
 */

import { supabase } from "@/integrations/supabase/client";

export interface Entitlement {
  feature_key: string;
  is_enabled: boolean;
  limit_value: number | null;
}

export interface EntitlementCheckResult {
  allowed: boolean;
  reason?: string;
  denialCode?: 'plan_limit' | 'quota_exceeded' | 'permission_denied';
}

/**
 * Get all entitlements for a tenant (plan + addons)
 */
export async function getTenantEntitlements(tenantId: string): Promise<Entitlement[]> {
  const { data, error } = await supabase.rpc('get_tenant_entitlements_v2' as any, {
    p_tenant_id: tenantId
  });

  if (error) {
    console.error('Error fetching entitlements:', error);
    throw error;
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
  metadata?: Record<string, any>
): Promise<void> {
  const { error } = await supabase
    .from('entitlement_denials' as any)
    .insert({
      tenant_id: tenantId,
      user_id: userId,
      feature_key: featureKey,
      denial_reason: denialReason,
      requested_action: requestedAction,
      metadata: metadata || {}
    });

  if (error) {
    console.error('Error logging entitlement denial:', error);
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
      denialCode: 'plan_limit'
    };
  }

  return { allowed: true };
}
