/**
// DIRECT FETCH: This file uses native fetch() intentionally — see docs/TECH_DEBT.md ARCH-1
 * M-Pesa/Integrations API Service - Backend-First Architecture
 *
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 */

import { backendApi } from './backendApi';
import { readCanonicalMpesa, writeCanonicalMpesa } from './mpesa-canonical-settings';
import {
  selectPayerFacingAccount,
  type BankAccountListItem,
} from './integrations-bank-account.helper';

// ============================================================================
// TYPES
// ============================================================================

/**
 * M-Pesa settings as this screen reads them, adapted from the canonical
 * `GET /finance/settings/mpesa` view (DEC-SETTINGS). Secrets, including the
 * consumer key, are WRITE-ONLY and never returned.
 */
export interface MpesaSettings {
  id: string;
  shortcode?: string | null;
  consumer_key?: string | null;
  environment?: 'sandbox' | 'production' | string | null;
  /** True when credentials are stored server-side (secrets never returned). */
  is_configured: boolean;
  /**
   * Server-side enablement — the canonical `payment_gateway_settings.is_active`
   * flag that charge initiation gates on (`finance-gateway-payments.service.ts`:
   * `if (!t || !cfg || !cfg.is_enabled) return failed;`). It is INDEPENDENT of
   * `is_configured`: a tenant can hold valid stored credentials with charges
   * switched off. Optional + read with `!!` so an older backend that omits the
   * field fails CLOSED (reads as "payments off") instead of claiming active.
   */
  is_enabled?: boolean;
}

/**
 * WRITE payload, sent to `POST /finance/settings/mpesa`. Carries the secrets
 * (`consumer_secret`, `passkey`) — accepted on save but never read back.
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
  const view = await readCanonicalMpesa();
  if (!view) return null;
  return {
    // One M-Pesa gateway row per tenant; the gateway key identifies it.
    id: 'mpesa',
    shortcode: view.business_shortcode ?? null,
    environment: view.is_sandbox === false ? 'production' : 'sandbox',
    is_configured: !!view.is_configured,
    is_enabled: !!view.is_enabled,
  };
}

export async function saveMpesaSettings(
  _tenantId: string,
  formData: MpesaFormData,
  existingId?: string
): Promise<void> {
  // Preserve-on-empty: the backend never returns secrets, so a blank secret
  // input means "keep the stored value"; writeCanonicalMpesa omits blanks.
  // The route is an upsert keyed by tenant; no per-id PATCH route exists.
  void existingId;
  await writeCanonicalMpesa({
    shortcode: formData.shortcode,
    consumer_key: formData.consumer_key,
    consumer_secret: formData.consumer_secret,
    passkey: formData.passkey,
    is_sandbox: formData.is_sandbox,
    is_enabled: formData.is_enabled,
  });
}

export async function testMpesaConnection(_params: {
  shortcode: string;
  consumer_key: string;
  consumer_secret: string;
  is_sandbox: boolean;
}): Promise<{ success: boolean; error?: string }> {
  // Backend tests the stored gateway config (saved credentials), not ad-hoc params.
  const { data } = await backendApi.post<{ success: boolean; message?: string }>(
    '/finance/settings/mpesa/test'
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
  country_code?: string;
  is_active: boolean;
  is_default: boolean;
}

/**
 * The backend stores bank accounts under the finance module — there is no
 * `/integrations/bank-accounts/default` route. The list returns one entry per
 * account; the onboarding form wants the payer-facing one.
 */
export async function fetchBankAccountSettings(
  _tenantId?: string
): Promise<BankAccountSettings | null> {
  // Read the canonical finance route (the write counterpart posts here too).
  // No `/default` sub-route exists, so fetch the list and pick the account the
  // payer-facing dialog shows. Returns null when none are configured.
  const { data } = await backendApi.get<BankAccountListItem[] | null>('/finance/bank-accounts');
  const accounts = Array.isArray(data) ? data : [];
  if (accounts.length === 0) return null;

  const primary = selectPayerFacingAccount(accounts);
  return {
    id: primary.id,
    tenant_id: primary.tenant_id,
    bank_name: primary.bank_name ?? '',
    account_name: primary.account_name ?? '',
    account_number: primary.account_number ?? '',
    swift_code: primary.swift_code ?? undefined,
    branch_name: primary.bank_code ?? undefined,
    currency: primary.currency,
    is_active: true,
    is_default: primary.is_primary ?? true,
  };
}

export async function saveBankAccountSettings(settings: BankAccountSettings): Promise<void> {
  // Create/UpdateBankAccountDto whitelist ONLY account_name/account_number/
  // bank_name/bank_code/swift_code/currency/is_primary (forbidNonWhitelisted
  // rejects anything else). tenant_id is derived from the JWT; branch_name maps
  // to the DTO's bank_code; payment_instructions/country_code/is_active/
  // is_default have no backing DTO column and are dropped.
  const payload: Record<string, string | boolean> = {
    account_name: settings.account_name,
    account_number: settings.account_number,
    bank_name: settings.bank_name,
    is_primary: settings.is_default,
  };
  if (settings.branch_name?.trim()) payload.bank_code = settings.branch_name.trim();
  if (settings.swift_code?.trim()) payload.swift_code = settings.swift_code.trim();
  if (settings.currency?.trim()) payload.currency = settings.currency.trim();

  // An EXISTING account must be UPDATED in place. POSTing again inserted a
  // second row flagged primary and left the stale one active — and the
  // payer-facing dialog reads `is_primary DESC, created_at ASC`, so parents kept
  // being told to transfer into the obsolete account. The id comes straight from
  // fetchBankAccountSettings (the same row the payer sees) and the backend
  // re-scopes it to the caller's tenant.
  const accountId = settings.id?.trim();
  if (accountId) {
    await backendApi.patch(`/finance/bank-accounts/${accountId}`, payload);
    return;
  }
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

export async function fetchCountryIntegrationConfig(
  tenantId: string
): Promise<CountryIntegrationConfig | null> {
  const { data } = await backendApi.get<CountryIntegrationConfig | null>(
    `/integrations/country-config/${tenantId}`
  );
  return data;
}

// ============================================================================
// GOOGLE CLASSROOM
// ============================================================================

/**
 * Secret-free projection of the Google Classroom integration (feature 73,
 * INV-SEC-023). Tokens never reach the browser; the backend owns the OAuth
 * ceremony and every provider read.
 */
export interface ClassroomIntegration {
  id: string;
  provider: 'google_classroom';
  is_active: boolean | null;
  last_synced_at: string | null;
}

export async function fetchGoogleClassroomIntegration(): Promise<ClassroomIntegration | null> {
  const { data } = await backendApi.get<ClassroomIntegration | null>(
    '/integrations/provider/google_classroom'
  );
  return data;
}

/**
 * Ask the backend to run a server-side Classroom sync with its stored
 * credential. No browser-fetched provider payload is sent or trusted.
 */
export async function requestClassroomSync(): Promise<void> {
  await backendApi.post('/integrations/google-classroom/sync', {});
}
