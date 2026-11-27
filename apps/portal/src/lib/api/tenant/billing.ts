/**
 * Tenant API - Usage, Billing, Payments, Country Presets & Translations
 */

import { backendApi } from '../backendApi';

// ============================================
// Usage & Billing
// ============================================

export interface TenantUsage {
  id: string;
  tenant_id: string;
  period_start: string;
  period_end: string;
  student_count: number;
  staff_count: number;
  storage_used_mb: number;
  api_calls: number;
  sms_sent: number;
  email_sent: number;
  created_at: string;
}

export async function fetchTenantUsage(
  _tenantId?: string,
  periodStart?: string,
  periodEnd?: string
): Promise<TenantUsage[]> {
  const { data } = await backendApi.get<TenantUsage[]>('/organization/usage', {
    params: { periodStart, periodEnd },
  });
  return data;
}

export async function fetchCurrentUsage(_tenantId?: string): Promise<TenantUsage | null> {
  const { data } = await backendApi.get<TenantUsage | null>('/organization/usage/current');
  return data;
}

// ============================================
// Billing
// ============================================

export interface Invoice {
  id: string;
  tenant_id: string;
  invoice_number: string;
  amount: string;
  currency: string;
  status: 'draft' | 'pending' | 'paid' | 'overdue' | 'cancelled';
  due_date: string;
  paid_at?: string;
  billing_period_start: string;
  billing_period_end: string;
  created_at: string;
}

export async function fetchBillingInvoices(_tenantId?: string): Promise<Invoice[]> {
  const { data } = await backendApi.get<Invoice[]>('/organization/billing/invoices');
  return data;
}

export async function downloadInvoice(invoiceId: string): Promise<string> {
  const { data } = await backendApi.get<{ url: string }>(
    `/organization/billing/invoices/${invoiceId}/download`
  );
  return data.url;
}

// ============================================
// Payment Methods
// ============================================

export interface PaymentMethod {
  id: string;
  tenant_id: string;
  type: 'card' | 'bank_transfer' | 'mpesa';
  is_default: boolean;
  last_four?: string;
  brand?: string;
  expiry_month?: number;
  expiry_year?: number;
  created_at: string;
}

export async function fetchPaymentMethods(): Promise<PaymentMethod[]> {
  const { data } = await backendApi.get<PaymentMethod[]>('/organization/billing/payment-methods');
  return data;
}

export async function addPaymentMethod(
  method: Omit<PaymentMethod, 'id' | 'created_at' | 'tenant_id'> & { tenant_id?: string }
): Promise<PaymentMethod> {
  const { data } = await backendApi.post<PaymentMethod>(
    '/organization/billing/payment-methods',
    method
  );
  return data;
}

export async function removePaymentMethod(id: string): Promise<void> {
  await backendApi.delete(`/organization/billing/payment-methods/${id}`);
}

export async function setDefaultPaymentMethod(id: string): Promise<void> {
  await backendApi.post(`/organization/billing/payment-methods/${id}/set-default`);
}

// ============================================
// Plan Changes
// ============================================
// Feature 36 FR-006 / US-36.2: the backend refuses every tenant-initiated
// upgrade/downgrade with SAAS.OFFER.UNAVAILABLE ("No approved offer is
// available for this tenant."). No portal surface offers these calls; they
// remain only as typed wrappers for the refused routes.

export async function upgradePlan(
  newPlanId: string,
  billingCycle: 'monthly' | 'yearly'
): Promise<void> {
  await backendApi.post('/organization/plan/upgrade', { planId: newPlanId, billingCycle });
}

export async function downgradePlan(newPlanId: string): Promise<void> {
  await backendApi.post('/organization/plan/downgrade', { planId: newPlanId });
}

export async function cancelPlan(reason?: string): Promise<void> {
  await backendApi.post('/organization/plan/cancel', { reason });
}

// Country Presets
export interface DetailedCountryPreset {
  id: string;
  country_code: string;
  name: string;
  country_name: string;
  currency: string;
  timezone: string;
  language?: string;
  grading_system?: string;
  formats: { date: string };
}

export type CountryPreset = DetailedCountryPreset;

/**
 * Get tenant's country preset ID.
 */
export async function getTenantCountryPresetId(_tenantId?: string): Promise<string | null> {
  const { data } = await backendApi.get<{ country_preset_id: string | null }>(
    '/organization/country-preset',
  );
  return data?.country_preset_id || null;
}

/**
 * Fetch detailed country preset info.
 */
export async function fetchDetailedCountryPreset(presetId?: string): Promise<DetailedCountryPreset | null> {
  if (!presetId) return null;
  const presets = await fetchCountryPresets();
  const key = presetId.toLowerCase();
  const preset = presets.find(
    (row) => row.id.toLowerCase() === key || row.country_code.toLowerCase() === key,
  );
  if (!preset) {
    throw new Error(`Configured country preset ${presetId} was not found`);
  }
  return {
    id: preset.id,
    country_code: preset.country_code,
    name: preset.country_name,
    country_name: preset.country_name,
    currency: preset.currency,
    timezone: preset.timezone,
    language: preset.language,
    grading_system: preset.grading_system,
    formats: { date: preset.date_format },
  };
}

// Country Preset Info
export interface CountryPresetInfo {
  id: string;
  country_code: string;
  country_name: string;
  currency: string;
  language: string;
  timezone: string;
  date_format: string;
  grading_system?: string;
}

export async function fetchCountryPresets(): Promise<CountryPresetInfo[]> {
  const { data } = await backendApi.get<CountryPresetInfo[]>('/organization/country-presets');
  return data;
}

// ============================================================================
// TRANSLATIONS
// ============================================================================

export interface Translation {
  id: string;
  tenant_id: string;
  key: string;
  language: string;
  value: string;
  created_at: string;
  updated_at: string;
}

export async function fetchTranslations(
  language?: string
): Promise<Translation[]> {
  const { data } = await backendApi.get<Translation[]>('/organization/translations', {
    params: language ? { language } : undefined,
  });
  return data;
}

export async function createTranslation(
  translation: Omit<Translation, 'id' | 'tenant_id' | 'created_at' | 'updated_at'>
): Promise<Translation> {
  const { data } = await backendApi.post<Translation>('/organization/translations', translation);
  return data;
}

export async function updateTranslation(
  translationId: string,
  updates: Partial<Translation>
): Promise<Translation> {
  const { data } = await backendApi.patch<Translation>(
    `/organization/translations/${translationId}`,
    updates
  );
  return data;
}

export * from './transfer-requests';
