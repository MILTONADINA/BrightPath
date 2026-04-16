import { backendApi } from '../backendApi';
import { prodConsole } from '@/lib/production-logger';
import type {
  SchoolFormData,
  OrganizationSchool,
  NetworkDashboardStats,
  TenantWithSchools,
  CreateInstitutionData,
  NetworkStats,
  NetworkMetrics,
} from './types-and-context';
import { fetchNetworkStats, fetchNetworkMetrics } from './network-and-analytics';

// ============================================================================
// SCHOOL CRUD
// ============================================================================

/**
 * Create a new school in an organization.
 * Backend endpoint: POST /owner/organizations/:id/schools (exists)
 */
export async function createSchool(
  organizationId: string,
  data: SchoolFormData
): Promise<{ id: string }> {
  const { data: result } = await backendApi.post<{ id: string }>(
    `/owner/organizations/${organizationId}/schools`,
    data
  );
  return result;
}

/**
 * Update a school's details.
 * Backend endpoint: PATCH /owner/schools/:id (exists)
 */
export async function updateSchool(
  schoolId: string,
  data: Partial<SchoolFormData>
): Promise<OrganizationSchool> {
  const { data: result } = await backendApi.patch<OrganizationSchool>(
    `/owner/schools/${schoolId}`,
    data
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
 * Backend endpoint: PATCH /owner/schools/:id (exists - sets status field)
 */
export async function suspendSchool(
  schoolId: string,
  suspend: boolean
): Promise<OrganizationSchool> {
  const { data } = await backendApi.patch<OrganizationSchool>(
    `/owner/schools/${schoolId}`,
    { status: suspend ? 'suspended' : 'active' }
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
    collection_rate: metrics.collection_rate,
    attendance_rate: metrics.attendance_rate,
    active_subscriptions: stats.totalSchools,
    schools_by_status: {
      active: stats.totalSchools,
      suspended: 0,
      pending: 0,
    },
    recent_enrollments: 0,
    monthly_revenue_trend: [],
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
    '/owner/institutions'
  );
  return data;
}

/**
 * Create a new institution (sub-tenant).
 * Backend endpoint: POST /owner/institutions (exists)
 */
export async function createInstitution(
  data: CreateInstitutionData
): Promise<{ id: string }> {
  const { data: result } = await backendApi.post<{ id: string }>(
    '/owner/institutions',
    data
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
  try {
    const { data } = await backendApi.get<UsageSnapshot>('/owner/usage/latest');
    return data;
  } catch {
    return { student_count: 0, storage_gb: 0 };
  }
}

export async function fetchUsageHistory(tenantId: string): Promise<Array<{
  snapshot_date: string;
  active_students: number;
  active_staff: number;
  storage_used_mb: number;
}>> {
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
  try {
    const { data } = await backendApi.get<{ planCode: string | null }>('/owner/plan-code');
    return data.planCode;
  } catch {
    return null;
  }
}
