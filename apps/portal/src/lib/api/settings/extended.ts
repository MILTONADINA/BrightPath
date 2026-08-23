/**
 * Settings API — Extended settings (WhatsApp, SMS, Admission formats, 2FA)
 */

import { backendApi } from '../backendApi';
import { invokeEdgeFunction } from '@/lib/services/edgeFunctionService';

// ============================================================================
// EXTENDED WHATSAPP SETTINGS
// ============================================================================

// READ shape of `GET /settings/integrations/whatsapp` (backend safeApiKeyView,
// R11-10): the api_key secret (access token) is never returned — a boolean
// `is_configured` is returned instead. Secret/write-only fields stay optional for
// the upsert payload (Partial<WhatsappDialogSettings>), but are absent on read.
export interface WhatsappDialogSettings {
  id?: string;
  tenant_id?: string;
  provider?: string;
  phone_number_id?: string;
  business_account_id?: string;
  is_active?: boolean;
  /** GET-only: whether an access token is stored (secret never returned). */
  is_configured?: boolean;
  // Write-only (sent on POST, never read back):
  access_token?: string;
  webhook_verify_token?: string;
  is_enabled?: boolean;
  is_sandbox?: boolean;
}

export async function fetchWhatsappDialogSettings(): Promise<WhatsappDialogSettings | null> {
  // Null means the tenant has not configured WhatsApp; a rejected read must
  // not prefill the dialog as if that were persisted state (INV-TRUTH-001).
  const { data } = await backendApi.get<WhatsappDialogSettings | null>('/settings/integrations/whatsapp');
  return data;
}

export async function upsertWhatsappDialogSettings(
  input: Partial<WhatsappDialogSettings>
): Promise<WhatsappDialogSettings> {
  const { data } = await backendApi.post<WhatsappDialogSettings>(
    '/settings/integrations/whatsapp',
    input
  );
  return data;
}

// The NestJS backend has no /settings/integrations/whatsapp/test handler (it
// would 404). The live probe is the deployed `test-whatsapp-connection` Supabase
// edge function, which exercises the provider credentials server-side.
export async function testWhatsappConnection(
  config: Record<string, unknown>
): Promise<{ success: boolean; error?: string }> {
  return invokeEdgeFunction<{ success: boolean; error?: string }>(
    'test-whatsapp-connection',
    config
  );
}

// ============================================================================
// EXTENDED SMS SETTINGS
// ============================================================================

// READ shape of `GET /settings/integrations/sms` (backend safeApiKeyView,
// R11-10): the api_key secret is never returned — a boolean `is_configured` is
// returned instead. Secret/write-only fields stay optional for the upsert payload
// (Partial<SmsDialogSettings>), but are absent on read.
export interface SmsDialogSettings {
  id?: string;
  tenant_id?: string;
  provider: string;
  sender_id?: string;
  is_active?: boolean;
  daily_limit?: number | null;
  /** GET-only: whether an api key is stored (secret never returned). */
  is_configured?: boolean;
  // Write-only (sent on POST, never read back):
  api_key?: string;
  username?: string;
  account_sid?: string;
  auth_token?: string;
  is_enabled?: boolean;
  is_sandbox?: boolean;
}

export async function fetchSmsDialogSettings(): Promise<SmsDialogSettings | null> {
  try {
    const { data } = await backendApi.get<SmsDialogSettings | null>('/settings/integrations/sms');
    return data;
  } catch {
    return null;
  }
}

export async function upsertSmsDialogSettings(
  input: Partial<SmsDialogSettings>
): Promise<SmsDialogSettings> {
  const { data } = await backendApi.post<SmsDialogSettings>(
    '/settings/integrations/sms',
    input
  );
  return data;
}

// The NestJS backend has no /settings/integrations/sms/test handler (it would
// 404). The live probe is the deployed `test-sms-connection` Supabase edge
// function, which exercises the provider credentials server-side.
export async function testSmsConnection(
  config: Record<string, unknown>
): Promise<{ success: boolean; error?: string }> {
  return invokeEdgeFunction<{ success: boolean; error?: string }>(
    'test-sms-connection',
    config
  );
}

// ============================================================================
// ADMISSION NUMBER FORMATS
// ============================================================================

export interface AdmissionNumberFormat {
  id?: string;
  tenant_id?: string;
  format_pattern: string;
  counter_start?: number;
  counter_current?: number;
  level_prefix?: string;
  created_at?: string;
  updated_at?: string;
}

export async function fetchAdmissionNumberFormat(): Promise<AdmissionNumberFormat | null> {
  try {
    const { data } = await backendApi.get<AdmissionNumberFormat | null>(
      '/settings/admission-numbers'
    );
    return data;
  } catch {
    return null;
  }
}

export async function upsertAdmissionNumberFormat(
  input: Partial<AdmissionNumberFormat>
): Promise<AdmissionNumberFormat> {
  const { data } = await backendApi.post<AdmissionNumberFormat>(
    '/settings/admission-numbers',
    input
  );
  return data;
}

// ============================================================================
// TWO-FACTOR AUTH
// ============================================================================

export interface TwoFactorSettings {
  id?: string;
  user_id?: string;
  enabled: boolean;
  secret?: string;
  backup_codes?: string[];
  created_at?: string;
  updated_at?: string;
}

export async function fetchTwoFactorStatus(): Promise<TwoFactorSettings | null> {
  try {
    const { data } = await backendApi.get<TwoFactorSettings | null>('/security/2fa/status');
    return data;
  } catch {
    return null;
  }
}

export async function enableTwoFactor(): Promise<TwoFactorSettings> {
  const { data } = await backendApi.post<TwoFactorSettings>('/security/2fa/enable');
  return data;
}

export async function disableTwoFactor(): Promise<void> {
  await backendApi.post('/security/2fa/disable');
}
