import { backendApi } from '../backendApi';
import { prodConsole } from '@/lib/production-logger';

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

// ============================================================================
// PLAN INSTANCES (owner-level)
// ============================================================================

export interface OwnerPlanInstance {
  id: string;
  tenant_id?: string;
  organization_id?: string;
  template_id?: string;
  template_snapshot?: Record<string, unknown>;
  status: string;
  effective_date?: string;
  end_date?: string;
  cadence: string;
  monthly_price?: number;
  annual_price?: number;
  created_at?: string;
  updated_at?: string;
  template?: { name?: string };
  organizations?: { name: string } | null;
  tenants?: { name: string } | null;
}

export async function fetchActivePlanInstances(): Promise<OwnerPlanInstance[]> {
  const { data } = await backendApi.get<OwnerPlanInstance[]>('/owner/plan-instances', {
    params: { status: 'active' },
  });
  return data;
}

export async function fetchAllPlanInstances(limit = 100): Promise<OwnerPlanInstance[]> {
  const { data } = await backendApi.get<OwnerPlanInstance[]>('/owner/plan-instances', {
    params: { limit },
  });
  return data;
}

export async function generateOverageInvoice(params: {
  tenantId: string;
  items: Array<{ description: string; quantity: number; unit_price: number; amount: number }>;
}): Promise<unknown> {
  const { data } = await backendApi.post('/owner/billing/overage-invoice', params);
  return data;
}

export async function generateBulkInvoice(params: {
  planInstanceId: string;
  billingPeriodStart: string;
  billingPeriodEnd: string;
}): Promise<{ invoiceId?: string }> {
  const { data } = await backendApi.post<{ invoiceId?: string }>(
    '/owner/billing/generate-invoice',
    params
  );
  return data;
}

// ============================================================================
// PLAN TEMPLATES
// ============================================================================

export interface PlanTemplateRow {
  id: string;
  name: string;
  status: string;
  pricing: Record<string, unknown>;
  features: Record<string, unknown>;
  parameters: Record<string, unknown>;
  version: number;
  created_at: string;
  updated_at: string;
}

export async function fetchPlanTemplates(): Promise<PlanTemplateRow[]> {
  const { data } = await backendApi.get<PlanTemplateRow[]>('/owner/plan-templates');
  return data;
}

// ============================================================================
// AUDIT LOGS (owner-level)
// ============================================================================

export async function fetchOwnerAuditLogs(limit = 20): Promise<Array<{
  id: string;
  action: string;
  entity_type: string;
  entity_id: string;
  user_id: string;
  tenant_id: string;
  metadata: Record<string, unknown>;
  created_at: string;
}>> {
  const { data } = await backendApi.get('/owner/audit-logs', {
    params: { limit },
  });
  return data;
}

// ============================================================================
// UPGRADE REQUESTS
// ============================================================================

export interface UpgradeRequest {
  id: string;
  status: string;
  reason: string | null;
  created_at: string;
  tenant?: { name: string } | null;
  requested_template?: { name: string } | null;
}

export async function fetchUpgradeRequests(): Promise<UpgradeRequest[]> {
  const { data } = await backendApi.get<UpgradeRequest[]>('/owner/upgrade-requests');
  return data;
}

export async function reviewUpgradeRequest(
  requestId: string,
  action: 'approve' | 'reject'
): Promise<void> {
  await backendApi.post(`/owner/upgrade-requests/${requestId}/review`, { action });
}

// ============================================================================
// PRINCIPAL TRANSFER REQUESTS (owner-level)
// ============================================================================

export async function fetchEligiblePrincipals(
  schoolId: string
): Promise<Array<{ id: string; full_name: string; email: string }>> {
  const { data } = await backendApi.get(`/owner/schools/${schoolId}/eligible-principals`);
  return data;
}

export async function requestPrincipalTransfer(params: {
  schoolId: string;
  currentPrincipalId?: string;
  requestedPrincipalId: string;
  reason?: string;
}): Promise<void> {
  await backendApi.post('/owner/principal-transfer-requests', params);
}

