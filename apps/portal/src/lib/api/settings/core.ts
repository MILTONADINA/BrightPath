import { patchSchoolProfile } from '../school-lifecycle';
/**
 * Settings API — Core settings (AI, Admission Numbers, Audit Logs, Academic Years, Tenants, System)
 */

import { backendApi } from '../backendApi';
import { unwrapPage } from '../pagination';

// ============================================================================
// TYPES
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

export interface Tenant {
  id: string;
  name: string;
  slug: string;
  type: string;
  status: string;
}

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

export interface PlanInstance {
  id: string;
  tenant_id: string;
  status: string;
  cadence: string;
  monthly_price: string;
  annual_price?: string;
  /**
   * The tenant's billing currency (`tenants.currency`). `plan_definitions` has
   * no currency column, which is why the plan card used to print a "KES"
   * literal on every market's price.
   */
  currency?: string;
  start_date: string;
  end_date?: string;
  template_snapshot?: Record<string, unknown>;
  template?: { name?: string };
}

// ============================================================================
// AI SETTINGS
// ============================================================================

export async function fetchAISettings(): Promise<AISettings | null> {
  const { data } = await backendApi.get<AISettings | null>('/settings/ai');
  return data;
}

export async function upsertAISettings(
  input: Partial<AISettings>
): Promise<AISettings> {
  const { data } = await backendApi.post<AISettings>('/settings/ai', input);
  return data;
}

// ============================================================================
// ADMISSION NUMBER SETTINGS
// ============================================================================

export async function fetchAdmissionNumberSettings(): Promise<AdmissionNumberSettings | null> {
  const { data } = await backendApi.get<AdmissionNumberSettings | null>(
    '/settings/admission-numbers'
  );
  return data;
}

export async function upsertAdmissionNumberSettings(
  input: Partial<AdmissionNumberSettings>
): Promise<AdmissionNumberSettings> {
  const { data } = await backendApi.post<AdmissionNumberSettings>(
    '/settings/admission-numbers',
    input
  );
  return data;
}

export async function getNextAdmissionNumber(): Promise<string> {
  const { data } = await backendApi.get<string>(
    '/settings/admission-numbers/next'
  );
  return data;
}

// ============================================================================
// AUDIT LOGS
// ============================================================================

export async function fetchSecurityEvents(
  limit = 100
): Promise<SecurityAuditLog[]> {
  const response = await backendApi.get<
    SecurityAuditLog[] | { data: SecurityAuditLog[]; meta?: { hasMore?: boolean } }
  >(
    '/settings/security-logs',
    { params: { limit } }
  );
  return unwrapPage({ data: response.data }).data;
}

export async function fetchAuditLogs(limit = 100): Promise<AuditLog[]> {
  const response = await backendApi.get<
    AuditLog[] | { data: AuditLog[]; meta?: { hasMore?: boolean } }
  >('/settings/audit-logs', {
    params: { limit },
  });
  return unwrapPage({ data: response.data }).data;
}

// ============================================================================
// ACADEMIC YEARS
// ============================================================================

export async function fetchAcademicYears(): Promise<AcademicYear[]> {
  const { data } = await backendApi.get<AcademicYear[]>(
    '/settings/academic-years'
  );
  return data;
}

// ============================================================================
// TENANTS
// ============================================================================

export async function fetchAllTenants(): Promise<Tenant[]> {
  const { data } = await backendApi.get<Tenant[]>('/settings/tenants');
  return data;
}

// ============================================================================
// SESSION MANAGEMENT (Placeholder)
// ============================================================================

export async function getActiveSessions(): Promise<unknown[]> {
  return [];
}

export async function revokeSession(_sessionId: string): Promise<void> {
}

// ============================================================================
// SYSTEM SETTINGS
// ============================================================================

/**
 * Read one tenant system setting back.
 *
 * The write half existed alone, so every settings select that persisted here
 * was a write-only sink: it reopened on its hardcoded default whatever the
 * tenant had saved.
 */
export async function fetchSystemSetting<T = Record<string, unknown>>(
  key: string,
  category = 'general',
): Promise<T | null> {
  const { data } = await backendApi.get<{ value: T } | null>(
    `/settings/system/${encodeURIComponent(key)}`,
    { params: { category } },
  );
  return (data?.value ?? null) as T | null;
}

export async function upsertSystemSetting(
  _tenantId: string,
  key: string,
  value: Record<string, unknown>
): Promise<void> {
  // UpsertSystemSettingDto whitelists ONLY setting_key/setting_value/category
  // (forbidNonWhitelisted rejects anything else). tenant_id is derived from the
  // caller's JWT, never trusted from the body — keep the param for the call site
  // signature but do not send it.
  await backendApi.post('/settings/system', {
    setting_key: key,
    setting_value: value,
  });
}

export async function updateSchool(
  schoolId: string,
  data: Record<string, unknown>
): Promise<void> {
  await patchSchoolProfile(schoolId, data);
}

export async function updateUserProfile(
  updates: Record<string, unknown>
): Promise<void> {
  await backendApi.patch('/users/me/profile', updates);
}
