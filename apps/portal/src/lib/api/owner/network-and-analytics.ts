import { backendApi } from '../backendApi';
import { prodConsole } from '@/lib/production-logger';

// ============================================================================
// NETWORK STATS
// ============================================================================

/**
 * Fetch network stats (total schools, students, staff).
 * Backend endpoint: GET /owner/network/stats (exists)
 */
export async function fetchNetworkStats(): Promise<NetworkStats> {
  const { data } = await backendApi.get<NetworkStats>('/owner/network/stats');
  return data;
}

/**
 * Fetch network subscription info.
 * Backend endpoint: GET /owner/network/subscription (exists)
 */
export async function fetchNetworkSubscription(): Promise<NetworkSubscription | null> {
  const { data } = await backendApi.get<NetworkSubscription | null>(
    '/owner/network/subscription'
  );
  return data;
}

/**
 * Fetch network-wide aggregated metrics (attendance rate, collection rate, revenue).
 * Backend endpoint: GET /owner/network/metrics (exists)
 */
export async function fetchNetworkMetrics(dateRange?: {
  start: string;
  end: string;
}): Promise<NetworkMetrics> {
  const { data } = await backendApi.get<NetworkMetrics>(
    '/owner/network/metrics',
    { params: dateRange }
  );
  return data;
}

// ============================================================================
// SCHOOLS DIRECTORY (with stats)
// ============================================================================

/**
 * Fetch schools directory list with stats (student_count, staff_count, principal).
 * This is the primary function for SchoolsDirectory.tsx and OwnerDashboard.tsx.
 * Backend endpoint: GET /owner/schools (exists, needs enhancement to include stats)
 *
 * NOTE: Backend needs to be enhanced to include:
 * - student_count (count of active students per school)
 * - staff_count (count of active staff per school)
 * - principal_name (from user_roles + profiles join)
 * - principal_id (from user_roles)
 */
export async function fetchSchoolsDirectoryList(
  search?: string
): Promise<SchoolDirectoryItem[]> {
  const { data } = await backendApi.get<SchoolDirectoryItem[]>(
    '/owner/schools',
    { params: { search, include: 'stats' } }
  );
  return data;
}

/**
 * Fetch schools list with stats (alias for fetchSchoolsDirectoryList).
 */
export async function fetchSchoolsListWithStats(
  _organizationId?: string,
  searchQuery?: string
): Promise<SchoolWithStats[]> {
  return fetchSchoolsDirectoryList(searchQuery);
}

/**
 * Fetch a single school by ID.
 * Backend endpoint: GET /owner/schools/:id (exists)
 */
export async function fetchSchoolById(
  schoolId: string
): Promise<OrganizationSchool> {
  const { data } = await backendApi.get<OrganizationSchool>(
    `/owner/schools/${schoolId}`
  );
  return data;
}

// ============================================================================
// DASHBOARD-SPECIFIC ENDPOINTS
// ============================================================================

/**
 * Fetch dashboard overview - schools list with full stats for OwnerDashboard.
 * Replaces the RPC call `get_network_overview`.
 * Backend endpoint: GET /owner/dashboard/schools
 *
 * NOTE: Backend endpoint needs to be created. It should:
 * - Return schools for the owner's tenant with:
 *   id, name, location, school_type, principal_name, student_count, staff_count, status, created_at
 * - Support optional search query parameter
 */
export async function fetchDashboardSchools(
  search?: string
): Promise<DashboardSchoolItem[]> {
  try {
    const { data } = await backendApi.get<DashboardSchoolItem[]>(
      '/owner/dashboard/schools',
      { params: search ? { search } : undefined }
    );
    return data;
  } catch (error) {
    prodConsole.warn('[OwnerAPI] Failed to fetch dashboard schools:', error);
    return [];
  }
}

/**
 * Fetch dashboard-specific metrics: recent enrollments + per-school collection rates.
 * Used by OwnerDashboard.tsx's "Network-Wide Metrics" card.
 * Backend endpoint: GET /owner/dashboard/metrics
 *
 * NOTE: Backend endpoint needs to be created. It should:
 * - Count students enrolled in the last 3 months across all schools in tenant
 * - Calculate per-school fee collection rates (paid / total_amount from invoices)
 * - Return { recentEnrollments, collectionRates: [{schoolId, schoolName, rate}] }
 */
export async function fetchDashboardMetrics(): Promise<DashboardMetrics | null> {
  try {
    const { data } = await backendApi.get<DashboardMetrics>(
      '/owner/dashboard/metrics'
    );
    return data;
  } catch (error) {
    prodConsole.warn('[OwnerAPI] Failed to fetch dashboard metrics:', error);
    return null;
  }
}

// ============================================================================
// ANALYTICS - SCHOOL COMPARISON
// ============================================================================

/**
 * Fetch inter-school comparison data for NetworkAnalytics.tsx.
 * Backend endpoint: GET /owner/analytics/school-comparison (exists, needs enhancement)
 *
 * NOTE: Backend endpoint needs enhancement. Currently returns 0 for
 * total_revenue, collection_rate, attendance_rate, avg_gpa.
 * It should compute per-school:
 * - student_count (active students)
 * - staff_count (active staff)
 * - total_revenue (sum of paid_amount from invoices in date range)
 * - collection_rate (paid / total_amount from invoices in date range)
 * - attendance_rate (present / total from attendance_records in date range)
 * - avg_gpa (from grades + assessments in date range, converted to 4.0 scale)
 * - active_plan (from tenant_subscription -> plan_catalog.tier_name)
 */
export async function fetchSchoolComparison(
  dateRange: { start: string; end: string }
): Promise<SchoolComparisonData[]> {
  const { data } = await backendApi.get<SchoolComparisonData[]>(
    '/owner/analytics/school-comparison',
    { params: dateRange }
  );
  return data;
}

// ============================================================================
// ANALYTICS - AGGREGATED REPORT
// ============================================================================

/**
 * Fetch a full aggregated report across all schools for NetworkAnalytics.tsx.
 * Backend endpoint: GET /owner/analytics/aggregated-report
 *
 * NOTE: Backend endpoint needs to be created. It should:
 * - Aggregate across all schools in the owner's tenant:
 *   total_schools, total_students (active), total_staff (active),
 *   total_revenue (sum paid_amount in date range),
 *   avg_collection_rate (paid / invoiced in date range),
 *   avg_attendance_rate (present / total records in date range),
 *   avg_gpa (from grades + assessments, 4.0 scale)
 * - Compute enrollment_trend: count of students per month (last 6 months) by admission_date
 * - Compute revenue_trend: sum of paid_amount per month (last 6 months) by paid_at
 */
export async function fetchAggregatedReport(
  dateRange: { start: string; end: string }
): Promise<AggregatedReportData> {
  try {
    const { data } = await backendApi.get<AggregatedReportData>(
      '/owner/analytics/aggregated-report',
      { params: dateRange }
    );
    return data;
  } catch (error) {
    prodConsole.warn('[OwnerAPI] Failed to fetch aggregated report, falling back:', error);
    // Fallback: compose from existing endpoints
    const [metrics, stats] = await Promise.all([
      fetchNetworkMetrics(dateRange),
      fetchNetworkStats(),
    ]);
    return {
      total_schools: stats.totalSchools,
      total_students: stats.totalStudents,
      total_staff: stats.totalStaff,
      total_revenue: metrics.total_revenue,
      avg_collection_rate: metrics.collection_rate,
      avg_attendance_rate: metrics.attendance_rate,
      avg_gpa: 0,
      enrollment_trend: [],
      revenue_trend: [],
    };
  }
}

// ============================================================================
// SHARED RESOURCES
// ============================================================================

/**
 * Fetch shared resources across schools in the network.
 * Backend endpoint: GET /owner/shared-resources (exists, returns [] stub)
 *
 * NOTE: Backend needs implementation. It should:
 * - Query the materials table for is_shared=true rows within the tenant's schools
 * - Return resource_type, resource_name, shared_by (school_id), shared_with, created_at
 */
export async function fetchSharedResources(): Promise<SharedResourceData[]> {
  const { data } = await backendApi.get<SharedResourceData[]>(
    '/owner/shared-resources'
  );
  return data;
}

// ============================================================================
// PRINCIPAL ASSIGNMENT
// ============================================================================

/**
 * Fetch schools with detailed principal info (name + email) for AssignPrincipals.tsx.
 * Backend endpoint: GET /owner/schools/with-principals
 *
 * NOTE: Backend endpoint needs to be created. It should:
 * - Fetch all schools in the tenant (ordered by name)
 * - For each school, join user_roles (role='principal') + profiles to get
 *   principal_id, principal_name, principal_email
 * - Return SchoolWithPrincipal[]
 */
export async function fetchSchoolsWithPrincipals(): Promise<SchoolWithPrincipal[]> {
  try {
    const { data } = await backendApi.get<SchoolWithPrincipal[]>(
      '/owner/schools/with-principals'
    );
    return data;
  } catch (error) {
    prodConsole.warn('[OwnerAPI] Failed to fetch schools with principals:', error);
    return [];
  }
}

/**
 * Fetch available users who could be assigned as principals.
 * Backend endpoint: GET /owner/organizations/:id/available-principals (exists)
 *
 * NOTE: Backend currently queries by designation containing 'principal'.
 * Should be enhanced to return all active staff profiles:
 * - id (profile id), full_name, email, phone
 */
export async function fetchAvailablePrincipals(
  organizationId: string
): Promise<AvailablePrincipal[]> {
  const { data } = await backendApi.get<AvailablePrincipal[]>(
    `/owner/organizations/${organizationId}/available-principals`
  );
  return data;
}

/**
 * Assign an existing user as principal of a school.
 * Backend endpoint: POST /owner/schools/:id/assign-principal (exists)
 *
 * The backend handles:
 * - Looking up the school's tenant_id
 * - Removing existing principal role for the school
 * - Creating new principal user_role entry
 */
export async function assignPrincipal(
  schoolId: string,
  userId: string
): Promise<void> {
  await backendApi.post(`/owner/schools/${schoolId}/assign-principal`, {
    userId,
  });
}

/**
 * Invite a new principal via email for a school.
 * Backend endpoint: POST /owner/schools/:id/invite-principal (exists)
 *
 * The backend handles:
 * - Looking up the school's tenant_id
 * - Creating user_invitations record
 * - Sending invitation email
 */
export async function invitePrincipal(
  schoolId: string,
  email: string,
  name: string
): Promise<void> {
  await backendApi.post(`/owner/schools/${schoolId}/invite-principal`, {
    email,
    name,
  });
}

// ============================================================================
