/**
 * Settings API — Extended settings (WhatsApp, SMS, Admission formats, 2FA)
 */

import { backendApi } from '../backendApi';

// ============================================================================
// EXTENDED WHATSAPP SETTINGS
// ============================================================================

export interface WhatsappDialogSettings {
  id?: string;
  tenant_id?: string;
  phone_number_id?: string;
  business_account_id?: string;
  access_token?: string;
  webhook_verify_token?: string;
  is_enabled?: boolean;
  is_sandbox?: boolean;
}

export async function fetchWhatsappDialogSettings(): Promise<WhatsappDialogSettings | null> {
  try {
    const { data } = await backendApi.get<WhatsappDialogSettings | null>('/settings/integrations/whatsapp');
    return data;
  } catch {
    return null;
  }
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

export async function testWhatsappConnection(
  config: Record<string, unknown>
): Promise<{ success: boolean; error?: string }> {
  const { data } = await backendApi.post<{ success: boolean; error?: string }>(
    '/settings/integrations/whatsapp/test',
    config
  );
  return data;
}

// ============================================================================
// EXTENDED SMS SETTINGS
// ============================================================================

export interface SmsDialogSettings {
  id?: string;
  tenant_id?: string;
  provider: string;
  api_key?: string;
  username?: string;
  sender_id?: string;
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

export async function testSmsConnection(
  config: Record<string, unknown>
): Promise<{ success: boolean; error?: string }> {
  const { data } = await backendApi.post<{ success: boolean; error?: string }>(
    '/settings/integrations/sms/test',
    config
  );
  return data;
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
      '/settings/admission-number-format'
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
    '/settings/admission-number-format',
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
