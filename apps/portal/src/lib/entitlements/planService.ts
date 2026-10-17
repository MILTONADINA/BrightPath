/**
 * Plan Service
 * Manages plan catalog, subscriptions, and addons
 *
 * All operations go through the NestJS backend API.
 * No direct Supabase calls — architecture consistency.
 */

import { backendApi } from "@/lib/api/backendApi";

export interface PlanCatalog {
  id: string;
  name: string;
  display_name: string;
  monthly_price_cents: number; // justified: integer minor-unit entitlement metadata, converted exactly before major-unit display.
  features: Record<string, unknown>;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface PlanFeature {
  id: string;
  plan_id: string;
  feature_key: string;
  feature_name: string;
  description: string | null;
  limit_value: number | null;
  is_enabled: boolean;
  created_at: string;
  updated_at: string;
}

export interface TenantSubscription {
  id: string;
  tenant_id: string;
  plan_id: string | null;
  status: 'trial' | 'active' | 'grace' | 'lapsed' | 'cancelled';
  trial_ends_at: string | null;
  current_period_start: string | null;
  current_period_end: string | null;
  cancel_at_period_end: boolean;
  cancelled_at: string | null;
  created_at: string;
  updated_at: string;
  plan_catalog?: PlanCatalog | null;
}

/**
 * Get all active plans from catalog
 */
export async function getActivePlans(): Promise<PlanCatalog[]> {
  const { data } = await backendApi.get<PlanCatalog[]>('/entitlements/plans');
  return data || [];
}

/**
 * Get plan features
 */
export async function getPlanFeatures(planId: string): Promise<PlanFeature[]> {
  const { data } = await backendApi.get<PlanFeature[]>(`/entitlements/plans/${planId}/features`);
  return data || [];
}

/**
 * Get tenant's current subscription
 */
export async function getTenantSubscription(tenantId: string): Promise<TenantSubscription | null> {
  // The backend uses the JWT tenant_id, so we don't need to pass tenantId in the URL
  // But we still accept it for API compatibility. The backend resolves tenant from JWT.
  void tenantId;
  const { data } = await backendApi.get<TenantSubscription | null>(
    '/entitlements/subscription',
  );
  return data;
}

/**
 * Subscribe tenant to a plan
 */
export async function subscribeToPlan(
  tenantId: string,
  planId: string,
  startTrial: boolean = true
): Promise<TenantSubscription> {
  // The backend uses the JWT tenant_id, so tenantId param is for API compatibility
  void tenantId;
  return subscribeCurrentTenantToPlan(planId, startTrial);
}

/**
 * Subscribe the tenant identified by the authenticated backend session.
 *
 * Onboarding can run before the freshly-created tenant has been reflected back
 * into AuthContext, so callers must not gate this request on cached profile
 * state. The backend remains authoritative and derives tenant_id from the JWT.
 */
export async function subscribeCurrentTenantToPlan(
  planId: string,
  startTrial: boolean = true,
): Promise<TenantSubscription> {
  const { data } = await backendApi.post<TenantSubscription>('/entitlements/subscription', {
    planId,
    startTrial,
  });
  return data;
}

/**
 * Cancel subscription (at period end)
 */
export async function cancelSubscription(tenantId: string): Promise<void> {
  // The backend uses the JWT tenant_id
  void tenantId;
  await backendApi.post('/entitlements/subscription/cancel');
}
