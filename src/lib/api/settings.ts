/**
 * Settings API Service
 *
 * Handles AI settings, admission numbers, audit logs, and academic years.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 */

import { backendApi } from './backendApi';

// ============================================================================
// TYPES - AI SETTINGS
// ============================================================================

export interface AISettings {
  id: string;
  tenant_id: string;
  ai_enabled: boolean;
  model_preference?: string | null;
  max_tokens?: number | null;
  temperature?: number | null;
  features_enabled?: string[];
  rate_limit_per_hour?: number | null;
  content_moderation: boolean;
  created_at: string;
  updated_at: string;
}

// ============================================================================
// TYPES - ADMISSION NUMBER SETTINGS
// ============================================================================

export interface AdmissionNumberSettings {
  id: string;
  tenant_id: string;
  prefix?: string | null;
  suffix?: string | null;
  start_number: number;
  current_number: number;
  pad_length: number;
  format?: string | null;
  academic_year_prefix: boolean;
  reset_yearly: boolean;
  created_at: string;
  updated_at: string;
}

// ============================================================================
// TYPES - AUDIT LOGS
// ============================================================================

export interface SecurityAuditLog {
  id: string;
  tenant_id: string;
  user_id?: string;
  action: string;
  resource_type?: string;
  resource_id?: string;
  ip_address?: string;
  user_agent?: string;
  created_at: string;
}

export interface AuditLog {
  id: string;
  tenant_id: string;
  user_id?: string;
  action: string;
  entity_type?: string;
  entity_id?: string;
  old_values?: Record<string, unknown>;
  new_values?: Record<string, unknown>;
  created_at: string;
}

// ============================================================================
// TYPES - ACADEMIC YEARS
// ============================================================================

export interface AcademicYear {
  id: string;
  tenant_id: string;
  name: string;
  start_date: string;
  end_date: string;
  is_current?: boolean;
  created_at: string;
  updated_at: string;
}

// ============================================================================
// TYPES - TENANT
// ============================================================================

export interface Tenant {
  id: string;
  name: string;
  slug: string;
  type: string;
  status: string;
}

// ============================================================================
// AI SETTINGS
// ============================================================================

/**
 * Fetch AI settings for current tenant.
 */
export async function fetchAISettings(): Promise<AISettings | null> {
  const { data } = await backendApi.get<AISettings | null>('/settings/ai');
  return data;
}

/**
 * Create or update AI settings.
 */
export async function upsertAISettings(
  input: Partial<AISettings>
): Promise<AISettings> {
  const { data } = await backendApi.post<AISettings>('/settings/ai', input);
  return data;
}

/**
 * Update AI settings by ID.
 */
export async function updateAISettings(
  id: string,
  input: Partial<AISettings>
): Promise<AISettings> {
  const { data } = await backendApi.put<AISettings>(`/settings/ai/${id}`, input);
  return data;
}

// ============================================================================
// ADMISSION NUMBER SETTINGS
// ============================================================================

/**
 * Fetch admission number configuration.
 */
export async function fetchAdmissionNumberSettings(): Promise<AdmissionNumberSettings | null> {
  const { data } = await backendApi.get<AdmissionNumberSettings | null>(
    '/settings/admission-numbers'
  );
  return data;
}

/**
 * Create or update admission number settings.
 */
export async function upsertAdmissionNumberSettings(
  input: Partial<AdmissionNumberSettings>
): Promise<AdmissionNumberSettings> {
  const { data } = await backendApi.post<AdmissionNumberSettings>(
    '/settings/admission-numbers',
    input
  );
  return data;
}

/**
 * Get the next admission number.
 */
export async function getNextAdmissionNumber(): Promise<string> {
  const { data } = await backendApi.get<string>(
    '/settings/admission-numbers/next'
  );
  return data;
}

// ============================================================================
// AUDIT LOGS
// ============================================================================

/**
 * Fetch security audit logs.
 */
export async function fetchSecurityEvents(
  limit = 100
): Promise<SecurityAuditLog[]> {
  const { data } = await backendApi.get<SecurityAuditLog[]>(
    '/settings/security-logs',
    { params: { limit } }
  );
  return data;
}

/**
 * Fetch general audit logs.
 */
export async function fetchAuditLogs(limit = 100): Promise<AuditLog[]> {
  const { data } = await backendApi.get<AuditLog[]>('/settings/audit-logs', {
    params: { limit },
  });
  return data;
}

// ============================================================================
// ACADEMIC YEARS
// ============================================================================

/**
 * Fetch academic years.
 */
export async function fetchAcademicYears(): Promise<AcademicYear[]> {
  const { data } = await backendApi.get<AcademicYear[]>(
    '/settings/academic-years'
  );
  return data;
}

// ============================================================================
// TENANTS (Admin only)
// ============================================================================

/**
 * Fetch all tenants (admin only).
 */
export async function fetchAllTenants(): Promise<Tenant[]> {
  const { data } = await backendApi.get<Tenant[]>('/settings/tenants');
  return data;
}

// ============================================================================
// SESSION MANAGEMENT (Placeholder - typically handled by Supabase Auth)
// ============================================================================

/**
 * Get active sessions for current user.
 * Note: This uses Supabase Auth directly in most implementations.
 */
export async function getActiveSessions(): Promise<unknown[]> {
  // Sessions are typically managed by Supabase Auth client directly
  // This is a placeholder that returns empty for backward compatibility
  return [];
}

/**
 * Invalidate a session.
 * Note: This uses Supabase Auth directly in most implementations.
 */
export async function revokeSession(_sessionId: string): Promise<void> {
  // Sessions are typically revoked via Supabase Auth client directly
  // This is a placeholder for backward compatibility
}

// ============================================================================
// INTEGRATION SETTINGS - SMS
// ============================================================================

export interface SmsSettings {
  id: string;
  tenant_id: string;
  provider: string;
  api_key_encrypted?: string | null;
  sender_id?: string | null;
  is_active?: boolean;
  daily_limit?: number | null;
  created_at?: string;
  updated_at?: string;
}

export interface UpsertSmsSettingsPayload {
  provider: string;
  api_key?: string;
  sender_id?: string;
  is_active?: boolean;
  daily_limit?: number;
}

/**
 * Fetch SMS settings for current tenant.
 */
export async function fetchSmsSettings(): Promise<SmsSettings | null> {
  const { data } = await backendApi.get<SmsSettings | null>('/settings/integrations/sms');
  return data;
}

/**
 * Create or update SMS settings.
 */
export async function upsertSmsSettings(
  input: UpsertSmsSettingsPayload
): Promise<SmsSettings> {
  const { data } = await backendApi.post<SmsSettings>('/settings/integrations/sms', input);
  return data;
}

// ============================================================================
// INTEGRATION SETTINGS - MPESA
// ============================================================================

export interface MpesaSettings {
  id: string;
  tenant_id: string;
  consumer_key: string;
  consumer_secret: string;
  passkey?: string | null;
  environment?: string | null;
  shortcode?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface UpsertMpesaSettingsPayload {
  consumer_key: string;
  consumer_secret: string;
  passkey?: string;
  environment?: string;
  shortcode?: string;
}

/**
 * Fetch Mpesa settings for current tenant.
 */
export async function fetchMpesaSettings(): Promise<MpesaSettings | null> {
  const { data } = await backendApi.get<MpesaSettings | null>('/settings/integrations/mpesa');
  return data;
}

/**
 * Create or update Mpesa settings.
 */
export async function upsertMpesaSettings(
  input: UpsertMpesaSettingsPayload
): Promise<MpesaSettings> {
  const { data } = await backendApi.post<MpesaSettings>('/settings/integrations/mpesa', input);
  return data;
}

// ============================================================================
// INTEGRATION SETTINGS - WHATSAPP
// ============================================================================

export interface WhatsappSettings {
  id: string;
  tenant_id: string;
  provider?: string | null;
  api_key_encrypted?: string | null;
  phone_number_id?: string | null;
  business_account_id?: string | null;
  is_active?: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface UpsertWhatsappSettingsPayload {
  provider?: string;
  api_key?: string;
  phone_number_id?: string;
  business_account_id?: string;
  is_active?: boolean;
}

/**
 * Fetch WhatsApp settings for current tenant.
 */
export async function fetchWhatsappSettings(): Promise<WhatsappSettings | null> {
  const { data } = await backendApi.get<WhatsappSettings | null>('/settings/integrations/whatsapp');
  return data;
}

/**
 * Create or update WhatsApp settings.
 */
export async function upsertWhatsappSettings(
  input: UpsertWhatsappSettingsPayload
): Promise<WhatsappSettings> {
  const { data } = await backendApi.post<WhatsappSettings>('/settings/integrations/whatsapp', input);
  return data;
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


// ============================================================================
// SYSTEM SETTINGS (Direct DB Access - Temporary)
// ============================================================================

import { supabase } from "@/integrations/supabase/client";

/**
 * Upsert a system setting.
 */
export async function upsertSystemSetting(
  tenantId: string,
  key: string,
  value: Record<string, unknown>
): Promise<void> {
  const { error } = await supabase
    .from("system_settings")
    .upsert({
      setting_key: key,
      setting_value: value,
      tenant_id: tenantId,
    } as unknown as { setting_key: string; setting_value: unknown; tenant_id: string });

  if (error) throw error;
}
