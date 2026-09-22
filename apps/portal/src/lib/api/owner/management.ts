import { backendApi } from '../backendApi';
import { isAxiosError } from 'axios';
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

/**
 * Create a new school in an organization.
 * Backend endpoint: POST /owner/organizations/:id/schools (CreateSchoolDto)
 */
export async function createSchool(
  organizationId: string,
  data: SchoolFormData,
  idempotencyKey?: string,
): Promise<{ id: string }> {
  const path = `/owner/organizations/${organizationId}/schools`;
  const body = toSchoolDto(data);
  const operationKey = idempotencyKey ?? crypto.randomUUID();
  try {
    const { data: result } = await backendApi.post<{ id: string }>(path, body, {
      headers: { 'Idempotency-Key': operationKey },
    });
    return result;
  } catch (error: unknown) {
    // A timeout/5xx/indeterminate conflict can happen after the atomic pair
    // committed. Resolve the stable operation identity before offering a retry;
    // blindly using a new key could create a second school.
    const status = isAxiosError(error) ? error.response?.status : undefined;
    const mayHaveCommitted =
      isAxiosError(error) &&
      (!error.response || status === 409 || (status !== undefined && status >= 500));
    if (mayHaveCommitted) {
      try {
        const recovered = await reconcileSchoolCreation(
          organizationId,
          operationKey,
          body,
        );
        if (recovered.status === 'completed') {
          return { id: recovered.school_id };
        }
      } catch {
        // Preserve the original POST failure; the UI keeps the row retryable.
      }
    }
    throw error;
  }
}

export async function reconcileSchoolCreation(
  organizationId: string,
  operationKey: string,
  request: Record<string, string>,
): Promise<
  | { status: 'completed'; school_id: string }
  | { status: 'not_found' }
> {
  const { data } = await backendApi.post<
    | { status: 'completed'; school_id: string }
    | { status: 'not_found' }
  >(
    `/owner/organizations/${organizationId}/schools/provisioning/${encodeURIComponent(operationKey)}/reconcile`,
    request,
  );
  return data;
}

/**
 * Update a school's details.
 * Backend endpoint: PATCH /owner/schools/:id (UpdateSchoolDto)
 */
export async function updateSchool(
  schoolId: string,
  data: Partial<SchoolFormData>,
): Promise<OrganizationSchool> {
  const { data: result } = await backendApi.patch<OrganizationSchool>(
    `/owner/schools/${schoolId}`,
    toSchoolDto(data),
  );
  return result;
}

/**
 * Delete a school.
 * Backend endpoint: DELETE /owner/schools/:id (exists)
 */
export async function deleteSchool(schoolId: string): Promise<void> {
  await backendApi.delete(`/owner/schools/${schoolId}`);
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
