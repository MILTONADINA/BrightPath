/**
// DIRECT FETCH: This file uses native fetch() intentionally — see docs/TECH_DEBT.md ARCH-1
 * M-Pesa/Integrations API Service - Backend-First Architecture
 *
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 */

import { backendApi } from './backendApi';

// ============================================================================
// TYPES
// ============================================================================

/**
 * READ shape of `GET /settings/integrations/mpesa` (backend safeMpesaView, R11-10).
 *
 * Secrets are WRITE-ONLY: the backend strips `consumer_secret` and `passkey` from
 * the response and exposes a boolean `is_configured` instead. Never type those
 * secret fields on the fetched shape — they are not returned.
 */
export interface MpesaSettings {
  id: string;
  shortcode?: string | null;
  consumer_key?: string | null;
  environment?: 'sandbox' | 'production' | string | null;
  /** True when credentials are stored server-side (secrets never returned). */
  is_configured: boolean;
}

/**
 * WRITE payload for `POST /settings/integrations/mpesa`. Still carries the
 * secrets (`consumer_secret`, `passkey`) — they are accepted on save but never
 * read back.
 */
export interface MpesaFormData {
  shortcode: string;
  consumer_key: string;
  consumer_secret: string;
  passkey: string;
  is_sandbox: boolean;
  is_enabled: boolean;
}

// ============================================================================
// M-PESA SETTINGS
// ============================================================================

export async function fetchMpesaSettings(_tenantId?: string): Promise<MpesaSettings | null> {
  const { data } = await backendApi.get<MpesaSettings | null>('/settings/integrations/mpesa');
  return data ?? null;
}

export async function saveMpesaSettings(
  _tenantId: string,
  formData: MpesaFormData,
  existingId?: string
): Promise<void> {
  // Preserve-on-empty: the backend never returns secrets, so a blank secret input
  // means "keep the stored value". Omit blank secrets rather than overwriting them.
  const consumerSecret = formData.consumer_secret.trim();
  const passkey = formData.passkey.trim();
  // UpsertMpesaSettingsDto whitelists ONLY consumer_key/consumer_secret/passkey/
  // environment/shortcode (forbidNonWhitelisted rejects anything else). There is
  // no `is_enabled` column — drop it. tenant_id is derived from the JWT.
  const payload = {
    shortcode: formData.shortcode.trim(),
    consumer_key: formData.consumer_key.trim(),
    ...(consumerSecret ? { consumer_secret: consumerSecret } : {}),
    ...(passkey ? { passkey } : {}),
    environment: formData.is_sandbox ? 'sandbox' : 'production',
  };

  // Backend endpoint is an upsert keyed by tenant; no per-id PATCH route exists.
  void existingId;
  await backendApi.post('/settings/integrations/mpesa', payload);
}

export async function testMpesaConnection(_params: {
  shortcode: string;
  consumer_key: string;
  consumer_secret: string;
  is_sandbox: boolean;
}): Promise<{ success: boolean; error?: string }> {
  // Backend tests the stored gateway config (saved credentials), not ad-hoc params.
  const { data } = await backendApi.post<{ success: boolean; message?: string }>(
    '/finance/settings/mpesa/test',
  );
  return { success: !!data?.success, error: data?.success ? undefined : data?.message };
}

// ============================================================================
// BANK ACCOUNT SETTINGS
// ============================================================================

export interface BankAccountSettings {
  id?: string;
  tenant_id?: string;
  bank_name: string;
  account_name: string;
  account_number: string;
  swift_code?: string;
  branch_name?: string;
  payment_instructions?: string;
  currency: string;
  country_code: string;
  is_active: boolean;
  is_default: boolean;
}

/**
 * Read shape of an item in `GET /finance/bank-accounts` (backend
 * FinanceBankAccountsService.toDto). The backend stores bank accounts under the
 * finance module — there is no `/integrations/bank-accounts/default` route. The
 * list returns one entry per account; the onboarding form wants the primary one.
 */
interface BankAccountListItem {
  id: string;
  tenant_id?: string;
  account_name?: string | null;
  account_number?: string | null;
  bank_name?: string | null;
  bank_code?: string | null;
  swift_code?: string | null;
  is_primary?: boolean | null;
}

export async function fetchBankAccountSettings(
  _tenantId?: string
): Promise<BankAccountSettings | null> {
  // Read the canonical finance route (the write counterpart posts here too).
  // No `/default` sub-route exists, so fetch the list and pick the primary
  // account (falling back to the first). Returns null when none are configured.
  const { data } = await backendApi.get<BankAccountListItem[] | null>('/finance/bank-accounts');
  const accounts = Array.isArray(data) ? data : [];
  if (accounts.length === 0) return null;

  const primary = accounts.find((a) => a.is_primary) ?? accounts[0];
  return {
    id: primary.id,
    tenant_id: primary.tenant_id,
    bank_name: primary.bank_name ?? '',
    account_name: primary.account_name ?? '',
    account_number: primary.account_number ?? '',
    swift_code: primary.swift_code ?? undefined,
    branch_name: primary.bank_code ?? undefined,
    currency: 'KES',
    country_code: 'KE',
    is_active: true,
    is_default: primary.is_primary ?? true,
  };
}

export async function saveBankAccountSettings(
  settings: Omit<BankAccountSettings, 'id'>
): Promise<void> {
  // CreateBankAccountDto whitelists ONLY account_name/account_number/bank_name/
  // bank_code/swift_code/currency/is_primary (forbidNonWhitelisted rejects
  // anything else). tenant_id is derived from the JWT; branch_name maps to the
  // DTO's bank_code; payment_instructions/country_code/is_active/is_default have
  // no backing DTO column and are dropped.
  const payload: Record<string, string | boolean> = {
    account_name: settings.account_name,
    account_number: settings.account_number,
    bank_name: settings.bank_name,
    is_primary: settings.is_default,
  };
  if (settings.branch_name?.trim()) payload.bank_code = settings.branch_name.trim();
  if (settings.swift_code?.trim()) payload.swift_code = settings.swift_code.trim();
  if (settings.currency?.trim()) payload.currency = settings.currency.trim();
  await backendApi.post('/finance/bank-accounts', payload);
}

// ============================================================================
// COUNTRY CONFIG
// ============================================================================

export interface CountryIntegrationConfig {
  id: string;
  name: string;
  payment_gateways?: Array<{
    provider: string;
    name: string;
    is_active: boolean;
    config?: unknown;
  }>;
}

export async function fetchCountryIntegrationConfig(tenantId: string): Promise<CountryIntegrationConfig | null> {
  const { data } = await backendApi.get<CountryIntegrationConfig | null>(
    `/integrations/country-config/${tenantId}`
  );
  return data;
}

// ============================================================================
// GOOGLE CLASSROOM
// ============================================================================

export interface ClassroomIntegration {
  id: string;
  provider: 'google_classroom';
  access_token: string;
  refresh_token: string;
  expires_at: string;
  last_sync_at: string | null;
  tenant_id: string;
}

export interface ClassroomCourse {
  id: string;
  name: string;
  section: string;
  descriptionHeading?: string;
  courseState: string;
  enrollmentCode: string;
}

export async function fetchGoogleClassroomIntegration(): Promise<ClassroomIntegration | null> {
  const { data } = await backendApi.get<ClassroomIntegration | null>(
    '/integrations/provider/google_classroom'
  );
  return data;
}

export async function syncClassroomCourses(courses: ClassroomCourse[], _tenantId: string): Promise<void> {
  await backendApi.post('/integrations/google-classroom/sync', { courses });
}

export async function fetchGoogleCourses(accessToken: string): Promise<ClassroomCourse[]> {
  const response = await fetch('https://classroom.googleapis.com/v1/courses', {
    headers: {
      'Authorization': `Bearer ${accessToken}`,
    },
  });

  if (!response.ok) throw new Error('Failed to fetch courses');

  const data = await response.json();
  return data.courses || [];
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function fetchGoogleGrades(accessToken: string): Promise<any[]> {
  const response = await fetch('https://classroom.googleapis.com/v1/courses/-/courseWork', {
    headers: {
      'Authorization': `Bearer ${accessToken}`,
    },
  });

  if (!response.ok) throw new Error('Failed to fetch assignments');

  const data = await response.json();
  return data.courseWork || [];
}
