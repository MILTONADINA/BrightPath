/**
 * Plans API Service - Backend-First Architecture
 *
 * Handles plan definitions, catalogs, and tenant plan management via NestJS
 * backend. The canonical plan catalog is served by GET /entitlements/plans
 * (@Controller('entitlements')); tenant plan changes go through
 * POST /organization/plan/upgrade. The previously-referenced /billing/plans/*
 * and /billing/tenant-plans/upgrade routes do not exist on the backend (404).
 */

import { backendApi } from './backendApi';
import { formatExactMoneyMinorUnits } from '@/lib/exact-money';

const centsToMoney = (cents: number): string =>
  formatExactMoneyMinorUnits(BigInt(cents));

export interface PlanEntitlement {
  id: string;
  plan_tier: string;
  feature_key: string;
  limit_value: number | null;
  is_enabled: boolean;
  description: string | null;
  created_at: string;
}

export interface PlanDefinition {
  id: string;
  tier: string;
  name: string;
  description: string | null;
  monthly_price: string;
  yearly_price: string;
  features: Record<string, unknown> | null;
  limits: Record<string, unknown> | null;
  status: string;
  created_at: string;
  updated_at: string;
  plan_entitlements: PlanEntitlement[];
}

export interface PlanCatalogItem {
  id: string;
  tier_name: string;
  display_name: string;
  description: string | null;
  monthly_price: string | null;
  annual_price: string | null;
  trial_days: number | null;
  is_active: boolean;
  sort_order: number;
  metadata: Record<string, unknown> | null;
  created_at: string;
  updated_at: string;
}

export interface TenantPlan {
  id: string;
  tenant_id: string;
  plan_tier: string;
  status: string;
  billing_cycle: string;
}

export type PlanChangeResult =
  | { kind: 'changed'; subscription: TenantPlan }
  | {
      kind: 'checkout';
      invoice_id: string;
      amount: string;
      currency: string;
    };

// Raw plan_catalog row from GET /entitlements/plans. Prices are stored in cents
// and monthly-only; there is no separate yearly-price column.
interface PlanCatalogRow {
  id: string;
  name: string;
  display_name?: string | null;
  monthly_price_cents?: number | null; // justified: integer minor units from the catalog, converted exactly before major-unit presentation.
  features?: Record<string, unknown> | null;
  is_active?: boolean | null;
  created_at?: string | null;
  updated_at?: string | null;
}

// Raw plan_features row from GET /entitlements/plans/:planId/features.
interface PlanFeatureRow {
  id: string;
  plan_id: string;
  feature_key: string;
  feature_name?: string | null;
  description?: string | null;
  limit_value: number | null;
  is_enabled?: boolean | null;
  created_at?: string | null;
}

/**
 * Fetch platform plans from the catalog (GET /entitlements/plans), adapted into
 * the PlanCatalogItem view model the platform plan list expects.
 */
export async function fetchPlatformPlans(): Promise<PlanCatalogItem[]> {
  const { data } = await backendApi.get<PlanCatalogRow[]>('/entitlements/plans');
  return (data ?? []).map((p, i) => {
    const monthlyCents = p.monthly_price_cents ?? 0;
    return {
      id: p.id,
      tier_name: p.name,
      display_name: p.display_name ?? p.name,
      description: null,
      monthly_price: centsToMoney(monthlyCents),
      annual_price: centsToMoney(monthlyCents * 12),
      trial_days: null,
      is_active: p.is_active ?? true,
      sort_order: i,
      metadata: null,
      created_at: p.created_at ?? '',
      updated_at: p.updated_at ?? '',
    };
  });
}

/**
 * Fetch plan definitions with their entitlements. Backed by
 * GET /entitlements/plans (catalog) + GET /entitlements/plans/:id/features
 * (per-plan features), mapped into the PlanDefinition view model.
 */
export async function fetchPlanDefinitions(): Promise<PlanDefinition[]> {
  const { data } = await backendApi.get<PlanCatalogRow[]>('/entitlements/plans');
  const plans = data ?? [];
  return Promise.all(
    plans.map(async (p) => {
      const monthlyCents = p.monthly_price_cents ?? 0;
      let features: PlanFeatureRow[] = [];
      try {
        const res = await backendApi.get<PlanFeatureRow[]>(
          `/entitlements/plans/${p.id}/features`
        );
        features = res.data ?? [];
      } catch {
        features = [];
      }
      return {
        id: p.id,
        tier: p.name,
        name: p.display_name ?? p.name,
        description: null,
        monthly_price: centsToMoney(monthlyCents),
        yearly_price: centsToMoney(monthlyCents * 12),
        features: p.features ?? null,
        limits: null,
        status: (p.is_active ?? true) ? 'active' : 'inactive',
        created_at: p.created_at ?? '',
        updated_at: p.updated_at ?? '',
        plan_entitlements: features.map((f) => ({
          id: f.id,
          plan_tier: p.name,
          feature_key: f.feature_key,
          limit_value: f.limit_value,
          is_enabled: f.is_enabled ?? false,
          description: f.description ?? null,
          created_at: f.created_at ?? '',
        })),
      };
    })
  );
}

/**
 * Fetch plan tier name by ID (GET /billing/plans/:planId/tier — this route
 * DOES exist on the backend, unlike the catalog/definitions routes).
 */
export async function fetchPlanTier(planId: string): Promise<{ tier_name: string } | null> {
  const { data } = await backendApi.get<{ tier_name: string } | null>(`/billing/plans/${planId}/tier`);
  return data;
}

/**
 * Move the tenant onto a different plan (POST /organization/plan/upgrade). The
 * tenant is derived from the JWT server-side; the body carries the target plan
 * id (a plan_catalog UUID) and billing cycle. There is no /billing/tenant-plans
 * /upgrade route.
 */
export async function upgradeTenantPlan(
  planId: string,
  billingCycle: "monthly" | "yearly"
): Promise<PlanChangeResult> {
  const { data } = await backendApi.post<PlanChangeResult>('/organization/plan/upgrade', {
    planId,
    billingCycle,
  });
  return data;
}
