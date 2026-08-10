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

// ============================================================================
// PRINCIPAL TRANSFER
// ============================================================================

// R65: aligned to the backend PlatformTransfersService DTO (was drifted —
// current_principal_id/new_principal_id/requested_at don't exist server-side).
export interface TransferRequest {
  id: string;
  tenant_id: string;
  tenant_name?: string;
  from_principal?: { full_name: string; email: string };
  to_principal?: { full_name: string; email: string };
  status: 'pending' | 'approved' | 'rejected' | 'cancelled';
  reason?: string;
  created_at?: string;
  approved_at?: string;
}

export async function fetchCurrentTransferRequest(
  tenantId?: string,
): Promise<TransferRequest | null> {
  // No per-tenant endpoint exists; derive the most recent still-open request
  // from the platform transfer-requests list. Degrade to null on any failure.
  try {
    const { data } = await backendApi.get('/platform/transfer-requests');
    const list: TransferRequest[] = Array.isArray(data)
      ? (data as TransferRequest[])
      : ((data as { data?: TransferRequest[] })?.data ?? []);
    const scoped = tenantId
      ? list.filter((r) => r.tenant_id === tenantId)
      : list;
    const open = scoped.find(
      (r) => r.status === 'pending' || r.status === 'approved',
    );
    return open ?? scoped[0] ?? null;
  } catch {
    return null;
  }
}

export async function fetchPendingTransferRequests(): Promise<TransferRequest[]> {
  const { data } = await backendApi.get<TransferRequest[]>('/owner/principal-transfer-requests');
  return data;
}

/**
 * Create a principal-transfer request. The only deployed create handler is the
 * OWNER-scoped POST /owner/principal-transfer-requests (the legacy
 * /organization/transfer-request had no handler and 404'd). The real route's DTO
 * is keyed on schoolId + requestedPrincipalId (both UUIDs), so callers must
 * supply those rather than a free-text email. A non-OWNER caller will be
 * rejected by the route's RolesGuard — guard the submit control upstream.
 */
export async function createTransferRequest(params: {
  schoolId: string;
  currentPrincipalId?: string;
  requestedPrincipalId: string;
  reason?: string;
}): Promise<void> {
  await backendApi.post('/owner/principal-transfer-requests', params);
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
