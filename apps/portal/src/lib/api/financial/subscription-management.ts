/**
 * Financial API — Subscription Plans & Fee Reminders
 */

import type { Json } from '@/integrations/supabase/types';
import { backendApi } from '../backend-api-client';
import {
  toExactMoneyString,
  toOptionalExactMoneyString,
} from '@/lib/exact-money';

// ============================================================================
// SUBSCRIPTION MANAGEMENT
// ============================================================================

export interface SubscriptionPlanData {
  id: string;
  name: string;
  code: string;
  description: string | null;
  tier: string;
  price_monthly: number | null;
  price_annually: number | null;
  max_students: number | null;
  max_staff: number | null;
  features: Json;
  limits?: Record<string, number>;
  is_active: boolean;
  created_at: string | null;
  updated_at: string | null;
}

export interface OrganizationInstitution {
  id: string;
  organization_id: string;
  tenant_id: string;
  tenant_name: string;
  assigned_at: string;
}

export interface SubscriptionAddon {
  id: string;
  name: string;
  description?: string;
  addon_type?: string;
  price: string;
  billing_cycle: 'monthly' | 'annually' | 'one_time';
}

export async function fetchSubscriptionPlans(): Promise<SubscriptionPlanData[]> {
  const { data } = await backendApi.get<SubscriptionPlanData[]>('/finance/subscription-plans');
  return data;
}

// The write route is POST /platform/subscription-plans (an UPSERT — include id
// to update). /finance/subscription-plans exposes only GET+DELETE, so the old
// POST/PATCH there 404'd. Body must match UpsertSubscriptionPlanDto
// ({ id?, name, tier, monthly_price, yearly_price }); other keys 400 under
// forbidNonWhitelisted.
//
// The two prices are EXACT DECIMAL STRINGS, not numbers: the DTO guards them
// with @IsExactMoney, which rejects a JSON number outright (INV-MONEY-002).
// Build them with `toExactMoneyString`/`requireExactMoneyString` from
// `@/lib/money-wire` — never with `String(x)` on a float.
export interface UpsertSubscriptionPlanInput {
  id?: string;
  name?: string;
  tier?: string;
  monthly_price?: string;
  yearly_price?: string;
}

export async function createSubscriptionPlan(
  plan: UpsertSubscriptionPlanInput
): Promise<void> {
  await backendApi.post('/platform/subscription-plans', {
    ...plan,
    monthly_price: toOptionalExactMoneyString(
      plan.monthly_price,
      'monthly_price',
    ),
    yearly_price: toOptionalExactMoneyString(
      plan.yearly_price,
      'yearly_price',
    ),
  });
}

export async function updateSubscriptionPlan(
  planId: string,
  updates: UpsertSubscriptionPlanInput
): Promise<void> {
  await backendApi.post('/platform/subscription-plans', {
    ...updates,
    id: planId,
    monthly_price: toOptionalExactMoneyString(
      updates.monthly_price,
      'monthly_price',
    ),
    yearly_price: toOptionalExactMoneyString(
      updates.yearly_price,
      'yearly_price',
    ),
  });
}

export async function deleteSubscriptionPlan(planId: string): Promise<void> {
  await backendApi.delete(`/finance/subscription-plans/${planId}`);
}

export async function fetchOrganizationInstitutions(
  orgId: string
): Promise<OrganizationInstitution[]> {
  const { data } = await backendApi.get<OrganizationInstitution[]>(
    `/finance/organizations/${orgId}/institutions`
  );
  return data;
}

export async function assignInstitutionToOrg(
  orgId: string,
  tenantId: string
): Promise<void> {
  await backendApi.post(`/finance/organizations/${orgId}/institutions`, { tenantId });
}

export async function removeInstitutionFromOrg(
  orgId: string,
  tenantId: string
): Promise<void> {
  await backendApi.delete(`/finance/organizations/${orgId}/institutions/${tenantId}`);
}

export async function fetchSubscriptionAddons(): Promise<SubscriptionAddon[]> {
  const { data } = await backendApi.get<SubscriptionAddon[]>('/finance/subscription-addons');
  return data;
}

// POST /finance/subscription-addons body (CreateSubscriptionAddonDto).
// INV-MONEY-002: `price` is @IsExactMoney — an exact decimal STRING, unlike the
// SubscriptionAddon READ shape, whose price the backend still returns as a number.
export interface CreateSubscriptionAddonInput {
  name: string; description?: string; addon_type?: string; price: string;
}

export async function createSubscriptionAddon(
  addon: CreateSubscriptionAddonInput
): Promise<SubscriptionAddon> {
  // The DTO whitelists only { name, description, addon_type, price } — extra
  // keys (billing_cycle etc.) 400 under forbidNonWhitelisted.
  const { data } = await backendApi.post<SubscriptionAddon>(
    '/finance/subscription-addons',
    {
      name: addon.name,
      description: addon.description,
      addon_type: addon.addon_type,
      price: toExactMoneyString(addon.price, 'price'),
    }
  );
  return data;
}

export async function fetchAvailableTenantsForOrg(
  orgId: string
): Promise<Array<{ id: string; name: string }>> {
  const { data } = await backendApi.get<Array<{ id: string; name: string }>>(
    `/finance/organizations/${orgId}/available-tenants`
  );
  return data;
}

export async function fetchUserOrganization(
  userId: string
): Promise<{ id: string; name: string } | null> {
  try {
    const { data } = await backendApi.get<{ id: string; name: string }>(
      `/finance/users/${userId}/organization`
    );
    return data;
  } catch {
    return null;
  }
}

export async function upsertOrganizationBillingContact(
  orgId: string,
  contact: { name: string; email: string; phone?: string }
): Promise<void> {
  await backendApi.post(`/finance/organizations/${orgId}/billing-contact`, contact);
}

export * from './fee-reminders';
