/**
 * Tenant plan/subscription shape mappers.
 *
 * The backend exposes plans & subscriptions under @Controller('entitlements')
 * (GET /entitlements/plans, GET /entitlements/subscription). These helpers
 * adapt the raw backend rows (plan_catalog, tenant_subscription) into the
 * portal's TenantPlan / PlanDefinition view models. Kept in a sibling file so
 * tenant/plans.ts stays within the 300-line portal god-file limit.
 */

import type { TenantPlan, PlanDefinition } from './plans';

// GET /entitlements/subscription -> one tenant_subscription row with the joined
// plan_catalog.
export interface SubscriptionResponse {
  id: string;
  tenant_id: string;
  plan_id: string | null;
  status: string;
  current_period_start: string | null;
  current_period_end: string | null;
  cancel_at_period_end?: boolean | null;
  plan_catalog?: { name?: string | null } | null;
}

// GET /entitlements/plans -> plan_catalog rows. Prices are stored in cents and
// monthly-only; there is no separate yearly-price column.
export interface PlanCatalogResponse {
  id: string;
  name: string;
  display_name?: string | null;
  monthly_price_cents?: number | null;
  features?: Record<string, unknown> | null;
  is_active?: boolean | null;
}

export function subscriptionToTenantPlan(sub: SubscriptionResponse): TenantPlan {
  return {
    id: sub.id,
    tenant_id: sub.tenant_id,
    plan_tier: sub.plan_catalog?.name ?? '',
    status: sub.status,
    started_at: sub.current_period_start ?? '',
    expires_at: sub.current_period_end ?? null,
    billing_cycle: 'monthly',
  };
}

export function planCatalogToDefinition(plan: PlanCatalogResponse): PlanDefinition {
  const monthly = (plan.monthly_price_cents ?? 0) / 100;
  return {
    id: plan.id,
    name: plan.display_name ?? plan.name,
    tier: plan.name,
    monthly_price: monthly,
    yearly_price: monthly * 12,
    features: plan.features ?? {},
    is_active: plan.is_active ?? true,
  };
}
