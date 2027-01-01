import { isAxiosError } from 'axios';
import { backendApi } from '../backendApi';
import { schoolAct } from '../school-lifecycle';
import type {
  SchoolFormData,
  OrganizationSchool,
  NetworkDashboardStats,
  TenantWithSchools,
  CreateInstitutionData,
} from './types-and-context';
import {
  fetchNetworkStats,
  fetchNetworkMetrics,
} from './network-and-analytics';

// ============================================================================
// SCHOOL CRUD
// ============================================================================

/**
 * Map the portal SchoolFormData onto the backend CreateSchoolDto/UpdateSchoolDto
 * shape. The DTOs whitelist ONLY name/address/phone/email/type (+ is_active on
 * update) and reject unknown keys (forbidNonWhitelisted) — so `school_type` must
 * be renamed to `type`, and empty optional strings are omitted rather than sent
 * (an empty string fails @IsEmail on `email`).
 */
function toSchoolDto(data: Partial<SchoolFormData>): Record<string, string> {
  const dto: Record<string, string> = {};
  if (data.name?.trim()) dto.name = data.name.trim();
  if (data.address?.trim()) dto.address = data.address.trim();
  if (data.phone?.trim()) dto.phone = data.phone.trim();
  if (data.email?.trim()) dto.email = data.email.trim();
  if (data.school_type?.trim()) dto.type = data.school_type.trim();
  if (data.level?.trim()) dto.level = data.level.trim();
  if (data.city?.trim()) dto.city = data.city.trim();
  if (data.country?.trim()) dto.country = data.country.trim();
  return dto;
}

/** The canonical response names the profile separately from the leaf and creation fact. */
export async function createSchool(
  organizationId: string,
  data: SchoolFormData,
  idempotencyKey?: string,
): Promise<{ id: string }> {
  const { name, type, level, ...contact } = toSchoolDto(data);
  const intent = idempotencyKey ?? crypto.randomUUID();
  const send = () => schoolAct<{ school_id: string }>('/organization/schools', {
    ...contact, group_root_id: organizationId, display_name: name, school_type: type ?? 'k12',
    ...(level ? { institution_level: level } : {}),
  }, intent);
  const created = await send().catch((error: unknown) => {
    // Recover a lost response through the canonical intent, never a new key.
    if (isAxiosError(error) && !error.response) return send();
    throw error;
  });
  return { id: created.school_id };
}

/**
 * Update a school's details.
 * Backend endpoint: PATCH /owner/schools/:id (UpdateSchoolDto)
 */
export async function updateSchool(
  schoolId: string,
  data: Partial<SchoolFormData>,
): Promise<OrganizationSchool> {
  const { name, ...patch } = toSchoolDto(data);
  if (name) {
    const { data: current } = await backendApi.get<OrganizationSchool>(`/owner/schools/${schoolId}`);
    if (!current.organization_id) throw new Error('School record unavailable');
    if (current.name !== name) {
      await schoolAct(`/organization/schools/${current.organization_id}/name-versions`, {
        display_name: name, base_version: 0,
      });
    }
    if (!Object.keys(patch).length) return { ...current, name };
  }
  const { data: result } = await backendApi.patch<OrganizationSchool>(
    `/owner/schools/${schoolId}`,
    patch,
  );
  return result;
}

/** Archive only after the caller supplies the exact name and a reason. */
export async function deleteSchool(schoolId: string, confirmation?: string, reason?: string): Promise<void> {
  const { data } = await backendApi.get<OrganizationSchool>(`/owner/schools/${schoolId}`);
  if (!data.organization_id || confirmation !== data.name || !reason?.trim()) {
    throw new Error('Confirm the school name and reason in School records.');
  }
  await schoolAct(`/organization/schools/${data.organization_id}/archive`, { reason: reason.trim() });
}

/**
 * Suspend or reactivate a school.
 * Backend endpoint: PATCH /owner/schools/:id. UpdateSchoolDto exposes the boolean
 * `is_active` (not a free-text `status`) — sending `status` would be rejected by
 * forbidNonWhitelisted, so suspension maps to is_active=false.
 */
export async function suspendSchool(
  schoolId: string,
  suspend: boolean,
): Promise<OrganizationSchool> {
  const { data } = await backendApi.patch<OrganizationSchool>(
    `/owner/schools/${schoolId}`,
    { is_active: !suspend },
  );
  return data;
}

// ============================================================================
// NETWORK DASHBOARD STATS (composed)
// ============================================================================

/**
 * Fetch full network dashboard stats by composing multiple endpoints.
 * Used when a single comprehensive stats object is needed.
 */
export async function fetchNetworkDashboardStats(): Promise<NetworkDashboardStats> {
  const [stats, metrics] = await Promise.all([
    fetchNetworkStats(),
    fetchNetworkMetrics(),
  ]);

  return {
    total_schools: stats.totalSchools,
    total_students: stats.totalStudents,
    total_staff: stats.totalStaff,
    total_revenue: metrics.total_revenue,
    currency: metrics.currency ?? null,
    collection_rate: metrics.collection_rate,
    attendance_rate: metrics.attendance_rate,
    // Nothing on either composed endpoint measures the four fields below. The
    // school count is NOT a subscription count and NOT a per-status breakdown,
    // and "0 recent enrolments" is not an observation — a stand-in constant may
    // never be handed on as a measurement (INV-TRUTH-002). They are null so any
    // consumer must render "not measured" instead of a plausible-looking figure.
    active_subscriptions: null,
    schools_by_status: null,
    recent_enrollments: null,
    monthly_revenue_trend: null,
  };
}

// ============================================================================
// INSTITUTIONS
// ============================================================================

/**
 * Fetch owner's institutions (sub-tenants).
 * Backend endpoint: GET /owner/institutions (exists)
 */
export async function fetchOwnerInstitutions(): Promise<TenantWithSchools[]> {
  const { data } = await backendApi.get<TenantWithSchools[]>(
    '/owner/institutions',
  );
  return data;
}

/**
 * Create a new institution (sub-tenant).
 * Backend endpoint: POST /owner/institutions (exists)
 */
export async function createInstitution(
  data: CreateInstitutionData,
): Promise<{ id: string }> {
  const { data: result } = await backendApi.post<{ id: string }>(
    '/owner/institutions',
    data,
  );
  return result;
}

// ============================================================================
// USAGE SNAPSHOTS
// ============================================================================

export interface UsageSnapshot {
  student_count: number;
  storage_gb: number;
}

export async function fetchLatestUsageSnapshot(): Promise<UsageSnapshot> {
  const { data } = await backendApi.get<UsageSnapshot>('/owner/usage/latest');
  return data;
}

export async function fetchUsageHistory(tenantId: string): Promise<
  Array<{
    snapshot_date: string;
    active_students: number;
    active_staff: number;
    storage_used_mb: number;
  }>
> {
  const { data } = await backendApi.get('/owner/usage/history', {
    params: { tenantId, limit: 6 },
  });
  return data;
}

export async function fetchUsageMetrics(): Promise<{
  studentsCount: number;
  staffCount: number;
  storageUsedMb: number;
}> {
  const { data } = await backendApi.get('/owner/usage/metrics');
  return data;
}

export async function fetchTenantPlanCode(): Promise<string | null> {
  // INV-TRUTH-001: a successful null means no plan; transport/database failure
  // must reject so quota metrics cannot present a genuine-looking empty state.
  const { data } = await backendApi.get<{ planCode: string | null }>(
    '/owner/plan-code',
  );
  return data.planCode;
}
