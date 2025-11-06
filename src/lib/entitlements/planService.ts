/**
 * Plan Service
 * Manages plan catalog, subscriptions, and addons
 */

import { supabase } from "@/integrations/supabase/client.ts";

export interface PlanCatalog {
  id: string;
  tier_name: string;
  display_name: string;
  description: string | null;
  monthly_price: number;
  annual_price: number;
  trial_days: number;
  is_active: boolean;
  sort_order: number;
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface PlanFeature {
  id: string;
  plan_id: string;
  feature_key: string;
  is_enabled: boolean;
  limit_value: number | null;
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface TenantSubscription {
  id: string;
  tenant_id: string;
  plan_id: string;
  status: 'trial' | 'active' | 'grace' | 'lapsed' | 'cancelled';
  trial_ends_at: string | null;
  current_period_start: string;
  current_period_end: string;
  cancel_at_period_end: boolean;
  cancelled_at: string | null;
  grace_period_ends_at: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface TenantAddon {
  id: string;
  tenant_id: string;
  addon_key: string;
  is_active: boolean;
  limit_value: number | null;
  price: number;
  starts_at: string;
  ends_at: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

/**
 * Get all active plans from catalog
 */
export async function getActivePlans(): Promise<PlanCatalog[]> {
  const { data, error } = await supabase
    .from("plan_catalog")
    .select('id, tier_name, display_name, description, monthly_price, annual_price, trial_days, is_active, sort_order, metadata, created_at, updated_at')
    .eq('is_active', true)
    .order('sort_order', { ascending: true });

  if (error) throw error;
  return (data || []) as unknown as PlanCatalog[];
}

/**
 * Get plan features
 */
export async function getPlanFeatures(planId: string): Promise<PlanFeature[]> {
  const { data, error } = await supabase
    .from("plan_features")
    .select('id, plan_id, feature_key, is_enabled, limit_value, metadata, created_at, updated_at')
    .eq('plan_id', planId);

  if (error) throw error;
  return (data || []) as unknown as PlanFeature[];
}

/**
 * Get tenant's current subscription
 */
export async function getTenantSubscription(tenantId: string): Promise<TenantSubscription | null> {
  const { data, error } = await supabase
    .from("tenant_subscription")
    .select('id, tenant_id, plan_id, status, trial_ends_at, current_period_start, current_period_end, cancel_at_period_end, cancelled_at, created_at, updated_at')
    .eq('tenant_id', tenantId)
    .maybeSingle();

  if (error) throw error;
  return data as unknown as TenantSubscription | null;
}

/**
 * Get tenant's active addons
 */
export async function getTenantAddons(tenantId: string): Promise<TenantAddon[]> {
  const { data, error } = await supabase
    .from("tenant_addons")
    .select('id, tenant_id, addon_key, is_active, limit_value, price, starts_at, ends_at, metadata, created_at, updated_at')
    .eq('tenant_id', tenantId)
    .eq('is_active', true)
    .is('ends_at', null)
    .order('created_at', { ascending: false });

  if (error) throw error;
  return (data || []) as unknown as TenantAddon[];
}

/**
 * Subscribe tenant to a plan
 */
export async function subscribeToPlan(
  tenantId: string,
  planId: string,
  startTrial: boolean = true
): Promise<TenantSubscription> {
  const plan = await supabase
    .from("plan_catalog")
    .select('trial_days')
    .eq('id', planId)
    .single();

  if (plan.error) throw plan.error;

  const now = new Date();
  const planData = plan.data as { trial_days?: number } | null;
  const trialDays = startTrial ? (planData?.trial_days || 0) : 0;
  const trialEndsAt = trialDays > 0
    ? new Date(now.getTime() + trialDays * 24 * 60 * 60 * 1000)
    : null;

  const periodEnd = new Date(now.getFullYear(), now.getMonth() + 1, now.getDate());

  const { data, error } = await supabase
    .from("tenant_subscription")
    .upsert({
      tenant_id: tenantId,
      plan_id: planId,
      status: startTrial && trialDays > 0 ? 'trial' : 'active',
      trial_ends_at: trialEndsAt?.toISOString(),
      current_period_start: now.toISOString(),
      current_period_end: periodEnd.toISOString()
    }, {
      onConflict: 'tenant_id'
    })
    .select()
    .single();

  if (error) throw error;
  return data as unknown as TenantSubscription;
}

/**
 * Add addon to tenant
 */
export async function addAddon(
  tenantId: string,
  addonKey: string,
  limitValue: number,
  price: number
): Promise<TenantAddon> {
  const { data, error } = await supabase
    .from("tenant_addons")
    .insert({
      tenant_id: tenantId,
      addon_key: addonKey,
      is_active: true,
      limit_value: limitValue,
      price: price
    })
    .select()
    .single();

  if (error) throw error;
  return data as unknown as TenantAddon;
}

/**
 * Cancel subscription (at period end)
 */
export async function cancelSubscription(tenantId: string): Promise<void> {
  const { error } = await supabase
    .from("tenant_subscription")
    .update({
      cancel_at_period_end: true,
      cancelled_at: new Date().toISOString()
    })
    .eq('tenant_id', tenantId);

  if (error) throw error;
}
