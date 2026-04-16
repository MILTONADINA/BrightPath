/**
 * Settings API — Core settings (AI, Admission Numbers, Audit Logs, Academic Years, Tenants, System)
 */

import { backendApi } from '../backendApi';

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
  monthly_price: number;
  annual_price?: number;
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
  const { data } = await backendApi.get<SecurityAuditLog[]>(
    '/settings/security-logs',
    { params: { limit } }
  );
  return data;
}

export async function fetchAuditLogs(limit = 100): Promise<AuditLog[]> {
  const { data } = await backendApi.get<AuditLog[]>('/settings/audit-logs', {
    params: { limit },
  });
  return data;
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

export async function updateSchool(
  schoolId: string,
  data: Record<string, unknown>
): Promise<void> {
  await backendApi.patch(`/organization/schools/${schoolId}`, data);
}

export async function updateUserProfile(
  updates: Record<string, unknown>
): Promise<void> {
  await backendApi.patch('/users/me/profile', updates);
}

// ============================================================================
// ACTIVITIES
// ============================================================================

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
// PLAN INSTANCES
// ============================================================================

export async function fetchActivePlanInstance(): Promise<PlanInstance | null> {
  try {
    const { data } = await backendApi.get<PlanInstance | null>('/billing/tenant-plans/active');
    return data;
  } catch {
    return null;
  }
}

// ============================================================================
// TEACHER LIST
// ============================================================================

export async function fetchTeachersList(): Promise<Array<{ id: string; full_name: string }>> {
  const { data } = await backendApi.get<Array<{ id: string; full_name: string }>>('/staff/teachers');
  return data || [];
}

// ============================================================================
// ORG ADMIN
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
