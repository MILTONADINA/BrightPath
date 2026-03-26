/**
 * Plans API Service - Backend-First Architecture
 *
 * Handles plan definitions, catalogs, and tenant plan management via NestJS backend.
 */

import { backendApi } from './backendApi';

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
  monthly_price: number;
  yearly_price: number;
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
  monthly_price: number | null;
  annual_price: number | null;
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

/**
 * Fetch platform plans from catalog
 */
export async function fetchPlatformPlans(): Promise<PlanCatalogItem[]> {
  const { data } = await backendApi.get<PlanCatalogItem[]>('/billing/plans/catalog');
  return data;
}

/**
 * Fetch plan definitions with entitlements
 */
export async function fetchPlanDefinitions(): Promise<PlanDefinition[]> {
  const { data } = await backendApi.get<PlanDefinition[]>('/billing/plans/definitions');
  return data;
}

/**
 * Fetch plan tier name by ID
 */
export async function fetchPlanTier(planId: string): Promise<{ tier_name: string } | null> {
  const { data } = await backendApi.get<{ tier_name: string } | null>(`/billing/plans/${planId}/tier`);
  return data;
}

/**
 * Upgrade tenant plan
 */
export async function upgradeTenantPlan(
  tenantId: string,
  currentPlanId: string | undefined,
  planTier: string,
  billingCycle: "monthly" | "yearly"
): Promise<TenantPlan> {
  const { data } = await backendApi.post<TenantPlan>('/billing/tenant-plans/upgrade', {
    tenantId,
    currentPlanId,
    planTier,
    billingCycle
  });
  return data;
}
