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
// SYSTEM SETTINGS
// ============================================================================

/**
 * Upsert a system setting.
 */
export async function upsertSystemSetting(
  tenantId: string,
  key: string,
  value: Record<string, unknown>
): Promise<void> {
  await backendApi.post('/settings/system', {
    tenant_id: tenantId,
    setting_key: key,
    setting_value: value,
  });
}

// ============================================================================
// SCHOOL SETTINGS (update)
// ============================================================================

export async function updateSchool(
  schoolId: string,
  data: Record<string, unknown>
): Promise<void> {
  await backendApi.patch(`/organization/schools/${schoolId}`, data);
}

// ============================================================================
// USER PROFILE UPDATE (settings)
// ============================================================================

export async function updateUserProfile(
  updates: Record<string, unknown>
): Promise<void> {
  await backendApi.patch('/users/me/profile', updates);
}

// ============================================================================
// ACTIVITIES / AUDIT LOGS (for AuditLogViewer)
// ============================================================================

export interface ActivityLog {
  id: string;
  tenant_id: string;
  user_id: string;
  entity_type: string;
  entity_id: string;
  action: string;
  metadata: unknown;
  created_at: string;
}

export async function fetchActivities(params: {
  entityType?: string;
  action?: string;
  dateFrom?: string;
  dateTo?: string;
  limit?: number;
}): Promise<ActivityLog[]> {
  const { data } = await backendApi.get<ActivityLog[]>('/settings/activities', {
    params,
  });
  return data;
}

// ============================================================================
// PLAN INSTANCES (for PlanSettings)
// ============================================================================

export interface PlanInstance {
  id: string;
  tenant_id: string;
  status: string;
  cadence: string;
  monthly_price: number;
  annual_price?: number;
  start_date: string;
  end_date?: string;
  template_snapshot?: Record<string, unknown>;
  template?: { name?: string };
}

export async function fetchActivePlanInstance(): Promise<PlanInstance | null> {
  try {
    const { data } = await backendApi.get<PlanInstance | null>('/billing/tenant-plans/active');
    return data;
  } catch {
    return null;
  }
}

// ============================================================================
// SSO SETTINGS
// ============================================================================

export interface SsoSettings {
  id?: string;
  tenant_id: string;
  provider_type: 'oauth' | 'saml';
  provider?: string;
  client_id?: string;
  client_secret?: string;
  redirect_uri?: string;
  entity_id?: string;
  sso_url?: string;
  certificate?: string;
  attribute_mapping?: Record<string, unknown>;
  is_enabled: boolean;
  updated_at?: string;
}

export async function fetchSsoSettings(): Promise<SsoSettings | null> {
  try {
    const { data } = await backendApi.get<SsoSettings | null>('/settings/integrations/sso');
    return data;
  } catch {
    return null;
  }
}

export async function upsertSsoSettings(
  input: Partial<SsoSettings>
): Promise<SsoSettings> {
  const { data } = await backendApi.post<SsoSettings>('/settings/integrations/sso', input);
  return data;
}

// ============================================================================
// EMAIL SETTINGS
// ============================================================================

export interface EmailSettings {
  id?: string;
  tenant_id: string;
  provider: string;
  smtp_host?: string;
  smtp_port?: number;
  smtp_username?: string;
  smtp_password?: string;
  from_email?: string;
  from_name?: string;
  use_tls?: boolean;
  use_ssl?: boolean;
  is_enabled: boolean;
}

export async function fetchEmailSettings(): Promise<EmailSettings | null> {
  try {
    const { data } = await backendApi.get<EmailSettings | null>('/settings/integrations/email');
    return data;
  } catch {
    return null;
  }
}

export async function upsertEmailSettings(
  input: Partial<EmailSettings>
): Promise<EmailSettings> {
  const { data } = await backendApi.post<EmailSettings>('/settings/integrations/email', input);
  return data;
}

export async function testEmailConnection(
  config: Record<string, unknown>
): Promise<{ success: boolean; message?: string }> {
  const { data } = await backendApi.post<{ success: boolean; message?: string }>(
    '/settings/integrations/email/test',
    config
  );
  return data;
}

// ============================================================================
// EXTENDED WHATSAPP SETTINGS (dialog-level fields)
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
// EXTENDED SMS SETTINGS (dialog-level fields)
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
// PAYMENT GATEWAYS
// ============================================================================

export interface PaymentGatewayConfig {
  id?: string;
  tenant_id?: string;
  provider: string;
  config?: Record<string, unknown>;
  is_active?: boolean;
  is_test_mode?: boolean;
  created_at?: string;
  updated_at?: string;
}

export async function fetchPaymentGateway(
  provider: string
): Promise<PaymentGatewayConfig | null> {
  try {
    const { data } = await backendApi.get<PaymentGatewayConfig | null>(
      '/settings/integrations/payment-gateways',
      { params: { provider } }
    );
    return data;
  } catch {
    return null;
  }
}

export async function upsertPaymentGateway(
  input: Partial<PaymentGatewayConfig>
): Promise<PaymentGatewayConfig> {
  const { data } = await backendApi.post<PaymentGatewayConfig>(
    '/settings/integrations/payment-gateways',
    input
  );
  return data;
}

// ============================================================================
// AI SETTINGS (for AISettings page)
// ============================================================================

export interface AISettingsDetailed {
  id?: string;
  tenant_id?: string;
  summaries_enabled?: boolean;
  templates_enabled?: boolean;
  heuristics_enabled?: boolean;
  ocr_enabled?: boolean;
  speech_enabled?: boolean;
  study_aids_enabled?: boolean;
  student_privacy_mode?: boolean;
  default_tts_language?: string;
  default_stt_language?: string;
  created_at?: string;
  updated_at?: string;
}

export async function fetchAISettingsDetailed(): Promise<AISettingsDetailed | null> {
  try {
    const { data } = await backendApi.get<AISettingsDetailed | null>('/settings/ai/detailed');
    return data;
  } catch {
    return null;
  }
}

export async function upsertAISettingsDetailed(
  input: Partial<AISettingsDetailed>
): Promise<AISettingsDetailed> {
  const { data } = await backendApi.post<AISettingsDetailed>('/settings/ai/detailed', input);
  return data;
}

export async function updateAISettingsDetailed(
  updates: Partial<AISettingsDetailed>
): Promise<void> {
  await backendApi.patch('/settings/ai/detailed', updates);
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
// COUNTRY PRESETS (for Integrations page)
// ============================================================================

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
// COUNTRY PRESETS (for SetupWizard)
// ============================================================================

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
// ONBOARDING STATE (for SetupRequired)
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

// ============================================================================
// TEACHER LIST (for admin timetable view)
// ============================================================================

export async function fetchTeachersList(): Promise<Array<{ id: string; full_name: string }>> {
  const { data } = await backendApi.get<Array<{ id: string; full_name: string }>>('/staff/teachers');
  return data || [];
}

// ============================================================================
// ORG ADMIN - SCHOOLS WITH COUNTS
// ============================================================================

export interface OrgSchoolWithCounts {
  id: string;
  name: string;
  status: string;
  student_count: number;
  staff_count: number;
}

export async function fetchOrgSchoolsWithCounts(): Promise<OrgSchoolWithCounts[]> {
  const { data } = await backendApi.get<OrgSchoolWithCounts[]>('/organization/schools-with-counts');
  return data || [];
}

// ============================================================================
// COURSE UNIT IMPORT
// ============================================================================

export async function importCourseUnits(units: Array<{
  course_code: string;
  unit_code: string;
  unit_name: string;
  credits?: number;
  description?: string;
  order_number?: number;
}>): Promise<{
  successful: number;
  failed: number;
  errors: Array<{ row: number; field: string; message: string; value?: string }>;
}> {
  const { data } = await backendApi.post('/imports/course-units', { units });
  return data;
}
