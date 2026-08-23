/**
 * Financial API — Subscription Plans & Fee Reminders
 */

import { backendApi } from '../backend-api-client';
import { toExactMoneyString } from '@/lib/exact-money';

// ============================================================================
// SUBSCRIPTION MANAGEMENT
// ============================================================================

export interface SubscriptionPlanData {
  id: string;
  name: string;
  code?: string;
  description?: string;
  tier?: string;
  price_monthly?: number;
  price_annually?: number;
  max_students?: number;
  max_staff?: number;
  features: unknown;
  limits?: Record<string, number>;
  is_active: boolean;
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
  price: number;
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
  await backendApi.post('/platform/subscription-plans', plan);
}

export async function updateSubscriptionPlan(
  planId: string,
  updates: UpsertSubscriptionPlanInput
): Promise<void> {
  await backendApi.post('/platform/subscription-plans', { ...updates, id: planId });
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

// ============================================================================
// FEE REMINDERS
// ============================================================================

export interface FeeReminderRule {
  id: string;
  tenant_id: string;
  name: string;
  trigger_type: 'before_due' | 'on_due' | 'after_due';
  days_offset: number;
  message_template_id?: string;
  channels: string[];
  is_enabled: boolean;
  created_at: string;
}

export interface FeeReminderLog {
  id: string;
  rule_id: string;
  student_id: string;
  sent_at: string;
  channel: string;
  status: 'sent' | 'failed' | 'delivered';
  error?: string;
}

export interface FeeReminderStats {
  total_sent: number;
  total_delivered: number;
  total_failed: number;
  delivery_rate: number;
}

export interface MessageTemplate {
  id: string;
  tenant_id: string;
  name: string;
  type: 'sms' | 'email' | 'whatsapp';
  category?: string;
  subject?: string;
  body: string;
  variables: string[];
  is_default: boolean;
  created_at: string;
}

export async function fetchFeeReminderRules(): Promise<FeeReminderRule[]> {
  const { data } = await backendApi.get<FeeReminderRule[]>('/finance/fee-reminders/rules');
  return data;
}

export async function createFeeReminderRule(
  rule: Omit<FeeReminderRule, 'id' | 'tenant_id' | 'created_at'>
): Promise<FeeReminderRule> {
  const { data } = await backendApi.post<FeeReminderRule>('/finance/fee-reminders/rules', rule);
  return data;
}

export async function updateFeeReminderRule(
  ruleId: string,
  updates: Partial<FeeReminderRule>
): Promise<FeeReminderRule> {
  const { data } = await backendApi.patch<FeeReminderRule>(
    `/finance/fee-reminders/rules/${ruleId}`,
    updates
  );
  return data;
}

export async function deleteFeeReminderRule(ruleId: string): Promise<void> {
  await backendApi.delete(`/finance/fee-reminders/rules/${ruleId}`);
}

export async function toggleFeeReminderRule(
  ruleId: string,
  enabled: boolean
): Promise<void> {
  await backendApi.post(`/finance/fee-reminders/rules/${ruleId}/toggle`, { enabled });
}

export async function fetchFeeReminderLogs(
  ruleId?: string,
  limit = 100
): Promise<FeeReminderLog[]> {
  const { data } = await backendApi.get<FeeReminderLog[]>('/finance/fee-reminders/logs', {
    params: { ruleId, limit },
  });
  return data;
}

export async function fetchFeeReminderStats(): Promise<FeeReminderStats> {
  const { data } = await backendApi.get<FeeReminderStats>('/finance/fee-reminders/stats');
  return data;
}

export async function fetchMessageTemplates(
  type?: 'sms' | 'email' | 'whatsapp'
): Promise<MessageTemplate[]> {
  const { data } = await backendApi.get<MessageTemplate[]>('/finance/message-templates', {
    params: type ? { type } : undefined,
  });
  return data;
}

export async function createMessageTemplate(
  template: Omit<MessageTemplate, 'id' | 'tenant_id' | 'created_at'>
): Promise<MessageTemplate> {
  const { data } = await backendApi.post<MessageTemplate>('/finance/message-templates', template);
  return data;
}

export async function updateMessageTemplate(
  templateId: string,
  updates: Partial<MessageTemplate>
): Promise<MessageTemplate> {
  const { data } = await backendApi.patch<MessageTemplate>(
    `/finance/message-templates/${templateId}`,
    updates
  );
  return data;
}

export async function deleteMessageTemplate(templateId: string): Promise<void> {
  await backendApi.delete(`/finance/message-templates/${templateId}`);
}

export async function triggerFeeReminders(
  ruleId?: string
): Promise<{ triggered: number; errors: number }> {
  const { data } = await backendApi.post<{ triggered: number; errors: number }>(
    '/finance/fee-reminders/trigger',
    { ruleId }
  );
  return data;
}
