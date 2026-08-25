/**
 * Tenant plan/subscription shape mappers.
 *
 * The backend exposes plans & subscriptions under @Controller('entitlements')
 * (GET /entitlements/plans, GET /entitlements/subscription). These helpers
 * adapt the raw backend rows (plan_catalog, tenant_subscription) into the
 * portal's TenantPlan / PlanDefinition view models. Kept in a sibling file so
 * tenant/plans.ts stays within the 300-line portal god-file limit.
 */

import type {
  TenantPlan,
  PlanDefinition,
  FeatureFlag,
  TenantFeatureFlag,
} from './plans';
import { formatExactMoneyMinorUnits } from '@/lib/exact-money';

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
  monthly_price_cents?: number | null; // justified: integer minor-unit catalog field, never a Decimal major-unit float.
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

// GET /feature-flags -> flags resolved for the caller's tenant (override
// applied). There is NO `GET /organization/feature-flags` route (404); the
// organization module only exposes PATCH override writes. So feature-flag reads
// MUST target `/feature-flags` and be mapped into the portal view models. The
// row id is the flag `key`, and the per-tenant toggle is keyed by that same key
// via `PATCH /organization/feature-flags/:key`.
export interface BackendFeatureFlagRow {
  key: string;
  name?: string;
  description?: string | null;
  default_enabled?: boolean;
  enabled: boolean;
  has_override?: boolean;
}

export function featureFlagRowToFlag(row: BackendFeatureFlagRow): FeatureFlag {
  return {
    id: row.key,
    tenant_id: '',
    feature_key: row.key,
    is_enabled: row.enabled,
  };
}

export function featureFlagRowToTenantFlag(
  row: BackendFeatureFlagRow,
): TenantFeatureFlag {
  return {
    id: row.key,
    tenant_id: '',
    feature_key: row.key,
    is_enabled: row.enabled,
    metadata: { name: row.name ?? row.key, description: row.description ?? null },
    created_at: '',
    updated_at: '',
  };
}

export function planCatalogToDefinition(plan: PlanCatalogResponse): PlanDefinition {
  const monthlyCents = plan.monthly_price_cents ?? 0;
  return {
    id: plan.id,
    name: plan.display_name ?? plan.name,
    tier: plan.name,
    monthly_price: formatExactMoneyMinorUnits(BigInt(monthlyCents)),
    yearly_price: formatExactMoneyMinorUnits(BigInt(monthlyCents * 12)),
    features: plan.features ?? {},
    is_active: plan.is_active ?? true,
  };
}
