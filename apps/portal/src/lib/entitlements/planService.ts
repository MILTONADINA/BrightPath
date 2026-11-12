/**
 * Plan Service
 * Manages plan catalog, subscriptions, and addons
 *
 * All operations go through the NestJS backend API.
 * No direct Supabase calls — architecture consistency.
 */

import { backendApi } from "@/lib/api/backendApi";
import {
  SaasOperationUnavailableError,
  assertOperationAdmitted,
} from "@/lib/api/saas-lifecycle/operation-gate";
import { SAAS_OPERATION } from "@/lib/api/saas-lifecycle/types";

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
 * Feature 93 (US-93.2, FR-003, BP-BLUEPRINT-0488-001): the prototype routes
 * POST /entitlements/subscription (saas.subscription.create) and
 * POST /entitlements/subscription/cancel (saas.subscription.cancel_legacy)
 * have no accepted requirement, acceptance or ADR, so no portal surface may
 * advertise or call them. The former `subscribeToPlan` and
 * `cancelSubscription` exports are removed; cancellation is now the
 * profile-gated POST /subscription/cancellations in
 * `@/lib/api/saas-lifecycle`, rendered only when the server admits it.
 *
 * `subscribeCurrentTenantToPlan` is kept only so existing importers compile
 * until the integrator removes them. It never sends a request: the gate below
 * defaults to absent and nothing in the portal can admit a prototype
 * operation (PROTOTYPE_OPERATIONS always refuses).
 *
 * @deprecated No UI may call this; it always throws SaasOperationUnavailableError.
 */
export async function subscribeCurrentTenantToPlan(
  planId: string,
  startTrial: boolean = true,
  admittedOperations: readonly string[] = [],
): Promise<TenantSubscription> {
  void planId;
  void startTrial;
  assertOperationAdmitted(admittedOperations, SAAS_OPERATION.subscriptionCreate);
  // Unreachable: PROTOTYPE_OPERATIONS is never admitted (see operation-gate.ts).
  throw new SaasOperationUnavailableError(SAAS_OPERATION.subscriptionCreate);
}
