/**
 * Tenant API Service
 *
 * Handles tenant plans, entitlements, configuration, and feature flags.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 */

import { backendApi } from './backendApi';

// ============================================
// Types
// ============================================

export interface TenantPlan {
  id: string;
  tenant_id: string;
  plan_tier: string;
  status: string;
  started_at: string;
  expires_at: string | null;
  billing_cycle: string;
}

export interface PlanEntitlement {
  feature_key: string;
  limit_value: number | null;
  is_enabled: boolean;
}

export interface PlanDefinition {
  id: string;
  name: string;
  tier: string;
  monthly_price: number;
  yearly_price: number;
  features: Record<string, unknown>;
  is_active: boolean;
}

// ============================================
// Plan Functions
// ============================================

export async function fetchTenantPlan(_tenantId?: string): Promise<TenantPlan | null> {
  const { data } = await backendApi.get<TenantPlan | null>('/organization/plan');
  return data;
}

export async function fetchTenantEntitlements(
  _tenantId?: string
): Promise<PlanEntitlement[]> {
  const { data } = await backendApi.get<PlanEntitlement[]>('/organization/entitlements');
  return data;
}

export async function fetchPlanDefinitions(): Promise<PlanDefinition[]> {
  const { data } = await backendApi.get<PlanDefinition[]>('/organization/plans');
  return data;
}

// ============================================
// Tenant Configuration
// ============================================

export interface TenantConfig {
  id: string;
  tenant_id: string;
  logo_url?: string;
  primary_color?: string;
  secondary_color?: string;
  timezone?: string;
  language?: string;
  date_format?: string;
  currency?: string;
  academic_year_start_month?: number;
}

export async function fetchTenantConfig(_tenantId?: string): Promise<TenantConfig | null> {
  const { data } = await backendApi.get<TenantConfig | null>('/organization/config');
  return data;
}

export async function updateTenantConfig(
  _tenantId: string,
  config: Partial<TenantConfig>
): Promise<TenantConfig> {
  const { data } = await backendApi.patch<TenantConfig>('/organization/config', config);
  return data;
}

// ============================================
// Feature Flags
// ============================================

export interface FeatureFlag {
  id: string;
  tenant_id: string;
  feature_key: string;
  is_enabled: boolean;
  config?: Record<string, unknown>;
}

export async function fetchFeatureFlags(_tenantId?: string): Promise<FeatureFlag[]> {
  const { data } = await backendApi.get<FeatureFlag[]>('/organization/feature-flags');
  return data;
}

export async function updateFeatureFlag(
  _tenantId: string,
  featureKey: string,
  isEnabled: boolean
): Promise<void> {
  await backendApi.patch(`/organization/feature-flags/${featureKey}`, { isEnabled });
}

export interface TenantFeatureFlag {
  id: string;
  tenant_id: string;
  feature_key: string;
  is_enabled: boolean;
  rollout_percentage?: number;
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export async function fetchTenantFeatureFlags(
  _tenantId?: string
): Promise<TenantFeatureFlag[]> {
  const { data } = await backendApi.get<TenantFeatureFlag[]>('/organization/feature-flags');
  return data;
}

export async function toggleFeatureFlag(id: string, isEnabled: boolean): Promise<void> {
  await backendApi.patch(`/organization/feature-flags/${id}/toggle`, { isEnabled });
}

export async function createFeatureFlag(
  flag: Omit<TenantFeatureFlag, 'id' | 'created_at' | 'updated_at'>
): Promise<TenantFeatureFlag> {
  const { data } = await backendApi.post<TenantFeatureFlag>(
    '/organization/feature-flags',
    flag
  );
  return data;
}

// ============================================
// Tenant Config (Extended)
// ============================================

export async function getTenantIdFromAuth(): Promise<string | null> {
  const { data } = await backendApi.get<{ tenantId: string | null }>('/auth/context');
  return data.tenantId;
}

export async function fetchTenantConfigTable(_tenantId?: string) {
  const { data } = await backendApi.get('/organization/config/detailed');
  return data;
}

// ============================================
// Locale Preferences
// ============================================

export interface LocalePreference {
  id: string;
  user_id: string;
  tenant_id: string;
  locale_code: string;
  date_format: string;
  time_format: '12h' | '24h';
  timezone: string;
  created_at: string;
  updated_at: string;
}

export interface SupportedLocale {
  id: string;
  tenant_id: string;
  locale_code: string;
  locale_name: string;
  is_default: boolean;
  is_active: boolean;
  created_at: string;
}

export async function fetchSupportedLocales(_tenantId?: string): Promise<SupportedLocale[]> {
  const { data } = await backendApi.get<SupportedLocale[]>('/organization/locales');
  return data;
}

export async function fetchUserLocalePreference(
  userId: string
): Promise<LocalePreference | null> {
  const { data } = await backendApi.get<LocalePreference | null>(
    `/users/${userId}/locale-preference`
  );
  return data;
}

export async function updateUserLocalePreference(
  userId: string,
  _tenantId: string,
  preferences: Partial<LocalePreference>
): Promise<void> {
  await backendApi.patch(`/users/${userId}/locale-preference`, preferences);
}

// ============================================
// Pricing Tiers
// ============================================

export interface PricingTier {
  id: string;
  name: string;
  display_name: string;
  price_monthly: number;
  price_annual: number | null;
  currency: string;
  max_students: number | null;
  features: string[];
  is_active: boolean;
  display_order: number;
}

export async function fetchPricingTiers(): Promise<PricingTier[]> {
  const { data } = await backendApi.get<PricingTier[]>('/organization/pricing-tiers');
  return data;
}

// ============================================
// Tenant Tier & Feature Flags
// ============================================

export async function fetchTenantTier(_tenantId?: string): Promise<string | null> {
  const { data } = await backendApi.get<{ tier: string | null }>('/organization/tier');
  return data.tier;
}

export async function fetchTenantTierDetails(_tenantId?: string) {
  const { data } = await backendApi.get('/organization/tier/details');
  return data;
}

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
  amount: number;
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
  method: Omit<PaymentMethod, 'id' | 'created_at'>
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

// ============================================
// Country Presets
// ============================================

export interface CountryPreset {
  id: string;
  country_code: string;
  country_name: string;
  currency: string;
  date_format: string;
  timezone: string;
  academic_year_start: number;
  grading_system?: string;
  locale_code?: string;
}

/**
 * Get tenant's country preset ID.
 */
export async function getTenantCountryPresetId(_tenantId?: string): Promise<string | null> {
  try {
    const { data } = await backendApi.get<{ country_preset_id: string | null }>('/organization/country-preset');
    return data?.country_preset_id || null;
  } catch {
    return null;
  }
}

/**
 * Fetch detailed country preset info.
 */
export async function fetchDetailedCountryPreset(presetId?: string): Promise<CountryPreset | null> {
  try {
    const url = presetId ? `/organization/country-presets/${presetId}` : '/organization/country-preset/detailed';
    const { data } = await backendApi.get<CountryPreset>(url);
    return data;
  } catch {
    return null;
  }
}

// ============================================================================
// COUNTRY PRESETS
// ============================================================================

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

// ============================================================================
// PRINCIPAL TRANSFER
// ============================================================================

export interface TransferRequest {
  id: string;
  tenant_id: string;
  current_principal_id: string;
  new_principal_id: string;
  status: 'pending' | 'approved' | 'rejected' | 'cancelled';
  reason?: string;
  requested_at: string;
  decided_at?: string;
  decided_by?: string;
}

export async function fetchCurrentTransferRequest(): Promise<TransferRequest | null> {
  try {
    const { data } = await backendApi.get<TransferRequest>('/organization/transfer-request/current');
    return data;
  } catch {
    return null;
  }
}

export async function fetchPendingTransferRequests(): Promise<TransferRequest[]> {
  const { data } = await backendApi.get<TransferRequest[]>('/organization/transfer-requests/pending');
  return data;
}

export async function createTransferRequest(
  newPrincipalId: string,
  reason?: string
): Promise<TransferRequest> {
  const { data } = await backendApi.post<TransferRequest>('/organization/transfer-request', {
    newPrincipalId,
    reason,
  });
  return data;
}

export async function cancelTransferRequest(requestId: string): Promise<void> {
  await backendApi.post(`/organization/transfer-requests/${requestId}/cancel`);
}

export async function decidePrincipalTransfer(
  requestId: string,
  approved: boolean,
  notes?: string
): Promise<void> {
  await backendApi.post(`/organization/transfer-requests/${requestId}/decide`, {
    approved,
    notes,
  });
}
