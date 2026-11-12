/**
 * Plan Service
 * Read-only plan catalog and subscription status, plus cancellation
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

/*
 * Feature 36 FR-009 / FR-011 / FR-012 (BP-SAAS-CATALOG-001, BP-SAAS-TRIAL-001,
 * BP-SAAS-ACTIVATE-001): the client may only READ plans, offers and the
 * current subscription. There is intentionally no subscribe, free-plan,
 * tier-activation or start-trial call here, and no trial default: a client
 * plan request alone must never start a trial or grant an entitlement.
 * Subscriptions activate server-side only from approved terms plus any
 * required conclusive collection evidence. Approved offers are read through
 * `fetchTenantOffers` in `@/lib/api/tenant/offers`.
 *
 * Feature 93 (US-93.2, FR-003, BP-BLUEPRINT-0488-001): the prototype routes
 * POST /entitlements/subscription (saas.subscription.create) and
 * POST /entitlements/subscription/cancel (saas.subscription.cancel_legacy)
 * have no accepted requirement, acceptance or ADR, so no portal surface may
 * advertise or call them. The former `subscribeToPlan`, `cancelSubscription`
 * and `subscribeCurrentTenantToPlan` exports are removed; cancellation is the
 * profile-gated POST /subscription/cancellations in `@/lib/api/saas-lifecycle`,
 * rendered only when the server admits it.
 */
