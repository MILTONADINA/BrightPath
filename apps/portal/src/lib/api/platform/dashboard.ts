/**
 * Platform API — Dashboard, API Keys, Changelog, Maintenance, HOD Audit, Metrics
 */

import { backendApi } from '../backend-api-client';

// API KEYS
// ============================================================================

export interface ApiKey {
  id: string;
  name: string;
  key_prefix: string;
  permissions: string[];
  last_used_at: string | null;
  created_at: string;
  expires_at: string | null;
  is_active: boolean;
  usage_count: number;
}

export async function fetchApiKeys(): Promise<ApiKey[]> {
  const { data } = await backendApi.get<ApiKey[]>('/platform/api-keys');
  return data;
}

export async function saveApiKeys(keys: ApiKey[]): Promise<void> {
  await backendApi.put('/platform/api-keys', { keys });
}

// ============================================================================
// CHANGELOG
// ============================================================================

export interface ChangelogEntry {
  id: string;
  version: string;
  title: string;
  content: string;
  type: 'feature' | 'improvement' | 'bugfix' | 'security';
  is_published: boolean;
  published_at?: string;
  created_at: string;
}

export async function fetchChangelogEntries(): Promise<ChangelogEntry[]> {
  const { data } = await backendApi.get<ChangelogEntry[]>('/platform/changelog');
  return data;
}

export async function saveChangelogEntries(_entries: ChangelogEntry[]): Promise<void> {
  // No changelog persistence exists: the backend has no changelog table and
  // GET /platform/changelog intentionally returns []. Saving would 404, so this
  // is a no-op until a changelog table + write endpoint are introduced
  // (tracked as a BLOCKED migration in the org_billing API-drift sweep).
}

// ============================================================================
// MAINTENANCE MODE
// ============================================================================

export interface MaintenanceConfig {
  enabled: boolean;
  message?: string;
  scheduled_at?: string;
  expected_duration_minutes?: number;
  allowed_ips?: string[];
}

export async function fetchMaintenanceConfig(): Promise<MaintenanceConfig> {
  const { data } = await backendApi.get<MaintenanceConfig>('/platform/maintenance');
  return data;
}

export async function saveMaintenanceConfig(config: MaintenanceConfig): Promise<void> {
  await backendApi.put('/platform/maintenance', config);
}

// ============================================================================
// HOD AUDIT
// ============================================================================

export interface OrphanedHOD {
  id: string;
  user_id: string;
  full_name: string;
  email?: string;
  department_id?: string;
}

export interface DepartmentOption {
  id: string;
  name: string;
  has_hod: boolean;
}

export async function fetchOrphanedHODs(_tenantId: string): Promise<OrphanedHOD[]> {
  const { data } = await backendApi.get<OrphanedHOD[]>('/platform/hod-audit/orphaned');
  return data;
}

export async function fetchDepartmentsForAudit(_tenantId: string): Promise<DepartmentOption[]> {
  const { data } = await backendApi.get<DepartmentOption[]>('/platform/departments');
  return data;
}

export async function assignHodToDepartment(
  hodId: string,
  departmentId: string
): Promise<{ success: boolean }> {
  const { data } = await backendApi.post<{ success: boolean }>(
    '/platform/hod-audit/assign',
    { hodId, departmentId }
  );
  return data;
}

// ============================================================================
// PLATFORM DASHBOARD
// ============================================================================

export interface PlatformMetrics {
  total_tenants: number;
  active_tenants: number;
  total_students: number;
  total_staff: number;
  total_revenue: number;
  mrr: number;
  arr: number;
  churn_rate: number;
  growth_rate: number;
}

export interface TenantRow {
  id: string;
  name: string;
  slug?: string;
  plan?: string;
  status: 'active' | 'suspended' | 'pending';
  student_count: number;
  staff_count: number;
  created_at: string;
  subscription_end?: string;
}

export interface PaymentIssuesData {
  tenant_id: string;
  tenant_name: string;
  issue_type: 'overdue' | 'failed' | 'cancelled';
  amount: number;
  due_date: string;
  days_overdue?: number;
}

export interface QuotaBreach {
  tenant_id: string;
  tenant_name: string;
  resource: string;
  limit: number;
  current: number;
  percentage: number;
}

export async function fetchPlatformMetrics(): Promise<PlatformMetrics> {
  const { data } = await backendApi.get<PlatformMetrics>('/platform/metrics');
  return data;
}

export async function fetchPlatformTenantsList(
  searchQuery?: string
): Promise<TenantRow[]> {
  const { data } = await backendApi.get<TenantRow[]>('/platform/tenants', {
    params: searchQuery ? { search: searchQuery } : undefined,
  });
  return data;
}

export async function fetchPaymentIssues(): Promise<PaymentIssuesData[]> {
  const { data } = await backendApi.get<PaymentIssuesData[]>('/platform/payment-issues');
  return data;
}

export async function fetchQuotaBreaches(): Promise<QuotaBreach[]> {
  const { data } = await backendApi.get<QuotaBreach[]>('/platform/quota-breaches');
  return data;
}
