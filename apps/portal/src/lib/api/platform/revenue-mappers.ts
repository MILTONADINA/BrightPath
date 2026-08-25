/**
 * Pure mappers for the platform plan-catalog endpoint. Extracted from
 * revenue.ts to keep that module under the portal 300-line gate.
 */

import type { PlanCatalogItem, PlanFeatureItem } from './revenue';
import { toExactMoneyString } from '@/lib/exact-money';

/**
 * Shape returned by the backend `GET /platform/plans` endpoint. The backend
 * exposes plans as a single list (with embedded features/parameters) rather
 * than the separate plan-catalog / plan-features tables the UI was modelled on.
 */
export interface BackendPlan {
  id: string;
  name?: string;
  description?: string | null;
  tier?: string;
  status?: string;
  pricing?: { monthly?: string; annual?: string };
  features?: Record<string, boolean>;
  parameters?: Record<string, number>;
  created_at?: string;
  updated_at?: string;
}

export function unwrapList<T>(body: unknown): T[] {
  if (Array.isArray(body)) return body as T[];
  const inner = (body as { data?: unknown })?.data;
  return Array.isArray(inner) ? (inner as T[]) : [];
}

export function mapPlanCatalog(plans: BackendPlan[]): PlanCatalogItem[] {
  return plans.map((p, i) => ({
    id: p.id,
    tier_name: p.tier ?? '',
    display_name: p.name ?? p.tier ?? 'Plan',
    description: p.description ?? null,
    monthly_price: toExactMoneyString(p.pricing?.monthly ?? '0', 'monthly price'),
    annual_price: toExactMoneyString(p.pricing?.annual ?? '0', 'annual price'),
    trial_days: 0,
    is_active: (p.status ?? 'active') === 'active',
    sort_order: i,
    metadata: null,
    created_at: p.created_at ?? '',
    updated_at: p.updated_at ?? '',
  }));
}

export function mapPlanFeatures(plans: BackendPlan[]): PlanFeatureItem[] {
  const features: PlanFeatureItem[] = [];
  for (const p of plans) {
    for (const key of Object.keys(p.features ?? {})) {
      features.push({
        id: `${p.id}:${key}`,
        plan_id: p.id,
        feature_key: key,
        is_enabled: Boolean(p.features?.[key]),
        limit_value: p.parameters?.[key] != null ? Number(p.parameters[key]) : null,
        metadata: null,
        created_at: p.created_at ?? '',
        updated_at: p.updated_at ?? '',
      });
    }
  }
  return features;
}
