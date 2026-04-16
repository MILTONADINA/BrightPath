/**
 * Settings API — Extended settings (Dialog-level WhatsApp/SMS, Admission formats, 2FA, Country presets, Roles, Signup, Onboarding)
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

// ============================================================================
// COUNTRY PRESETS
// ============================================================================

export interface CountryCurrency {
  code: string;
  symbol: string;
  name: string;
}

export interface EducationPreset {
  levels: string[];
  grading_system?: string;
  term_system?: string;
}

export interface CountryFormats {
  date: string;
  time: string;
  phone: string;
}

export interface CountryMessaging {
  sms_provider?: string;
  whatsapp_provider?: string;
}

export interface CountryPreset {
  id: string;
  name: string;
  currency: CountryCurrency;
  education?: EducationPreset;
  formats?: CountryFormats;
  messaging?: CountryMessaging;
  created_at?: string;
  updated_at?: string;
}

export async function fetchCountries(): Promise<CountryPreset[]> {
  const { data } = await backendApi.get<CountryPreset[]>('/settings/countries');
  return data;
}

export interface CountryPresetWithGateways {
  id: string;
  name: string;
  payment_gateways?: Array<{
    provider: string;
    name: string;
    is_active: boolean;
    config?: unknown;
  }>;
}

export async function fetchTenantCountryPreset(): Promise<CountryPresetWithGateways | null> {
  try {
    const { data } = await backendApi.get<CountryPresetWithGateways | null>(
      '/settings/country-preset'
    );
    return data;
  } catch {
    return null;
  }
}

export interface CountryPresetDetailed {
  id: string;
  name: string;
  currency: string;
  grading_system?: unknown;
  academic_structure?: unknown;
}

export async function fetchCountryPresetById(id: string): Promise<CountryPresetDetailed | null> {
  try {
    const { data } = await backendApi.get<CountryPresetDetailed>(`/settings/countries/${id}`);
    return data;
  } catch {
    return null;
  }
}

// ============================================================================
// ROLE DESCRIPTIONS
// ============================================================================

export interface RoleDescription {
  role_key: string;
  role_name: string;
  description: string;
  hierarchy_level: number;
  permissions: string[];
}

export async function fetchRoleDescriptions(): Promise<RoleDescription[]> {
  const { data } = await backendApi.get<RoleDescription[]>('/settings/role-descriptions');
  return data;
}

// ============================================================================
// SIGNUP INTENTS
// ============================================================================

export interface SignupIntent {
  id: string;
  email: string;
  full_name: string;
  choice: 'standalone' | 'group';
  token: string;
  status: 'pending' | 'confirmed' | 'expired';
  expires_at: string;
  created_at: string;
}

export async function fetchSignupIntentByToken(token: string): Promise<SignupIntent | null> {
  try {
    const { data } = await backendApi.get<SignupIntent>(`/auth/signup-intents/${token}`);
    return data;
  } catch {
    return null;
  }
}

export async function fetchSignupIntentByEmail(email: string): Promise<SignupIntent | null> {
  try {
    const { data } = await backendApi.get<SignupIntent>('/auth/signup-intents', {
      params: { email, status: 'pending' },
    });
    return data;
  } catch {
    return null;
  }
}

export async function sendResumeSignupEmail(email: string): Promise<void> {
  await backendApi.post('/auth/signup-intents/send-resume', { email });
}

// ============================================================================
// ONBOARDING STATE
// ============================================================================

export interface IncompleteOnboardingState {
  current_step: number;
  persona: string;
  completed_at: string | null;
}

export async function fetchIncompleteOnboardingState(): Promise<IncompleteOnboardingState | null> {
  try {
    const { data } = await backendApi.get<IncompleteOnboardingState>('/onboarding/incomplete-state');
    return data;
  } catch {
    return null;
  }
}
