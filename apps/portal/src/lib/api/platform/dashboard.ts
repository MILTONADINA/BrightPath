/**
 * Platform API — Dashboard, API Keys, Changelog, Maintenance, HOD Audit, Metrics, Directory, Reports, Audit Logs, Networks
 */

import { backendApi } from '../backend-api-client';
import type { AuditLogEntry, RateLimitConfig } from './types';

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

export async function saveChangelogEntries(entries: ChangelogEntry[]): Promise<void> {
  await backendApi.put('/platform/changelog', { entries });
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

// ============================================================================
// TENANT DIRECTORY
// ============================================================================

export interface TenantDirectoryEntry {
  id: string;
  name: string;
  slug?: string;
  status: 'active' | 'suspended' | 'pending';
  plan?: string;
  school_count: number;
  student_count: number;
  staff_count: number;
  subscription_end?: string;
  created_at: string;
}

export interface TenantRegistryEntry extends TenantDirectoryEntry {
  admin_email?: string;
  admin_name?: string;
  last_login?: string;
  revenue_mtd?: number;
}

export async function fetchTenantsForDirectory(): Promise<TenantDirectoryEntry[]> {
  const { data } = await backendApi.get<TenantDirectoryEntry[]>('/platform/tenants/directory');
  return data;
}

export async function fetchTenantRegistry(): Promise<TenantRegistryEntry[]> {
  const { data } = await backendApi.get<TenantRegistryEntry[]>('/platform/tenants/registry');
  return data;
}

export async function suspendTenant(tenantId: string): Promise<{ success: boolean }> {
  const { data } = await backendApi.post<{ success: boolean }>(
    `/platform/tenants/${tenantId}/suspend`
  );
  return data;
}

export async function activateTenant(tenantId: string): Promise<{ success: boolean }> {
  const { data } = await backendApi.post<{ success: boolean }>(
    `/platform/tenants/${tenantId}/activate`
  );
  return data;
}

export interface TenantPrincipal {
  id: string;
  name: string;
  email: string;
  role: string;
}

export async function fetchTenantPrincipal(tenantId: string): Promise<TenantPrincipal | null> {
  const { data } = await backendApi.get<TenantPrincipal | null>(
    `/platform/tenants/${tenantId}/principal`
  );
  return data;
}

// ============================================================================
// UNIQUE PLATFORM EXPORTS
// ============================================================================

export async function fetchTenantsWithPlans(): Promise<Tenant[]> {
  const { data } = await backendApi.get<Tenant[]>('/platform/tenants?include=plan');
  return data;
}

export interface AuditLogFilters {
  action?: string;
  entity_type?: string;
  tenant_id?: string;
  user_id?: string;
  dateFrom?: string;
  dateTo?: string;
  search?: string;
}

export interface FilteredAuditLogEntry extends AuditLogEntry {
  tenants?: { name: string };
  profiles?: { full_name: string };
}

export async function fetchFilteredAuditLogs(filters: AuditLogFilters): Promise<FilteredAuditLogEntry[]> {
  const { data } = await backendApi.get<FilteredAuditLogEntry[]>('/platform/audit-logs/filtered', {
    params: filters,
  });
  return data;
}

export async function fetchAuditLogActions(): Promise<string[]> {
  const { data } = await backendApi.get<string[]>('/platform/audit-logs/actions');
  return data;
}

export async function fetchAuditLogEntityTypes(): Promise<string[]> {
  const { data } = await backendApi.get<string[]>('/platform/audit-logs/entity-types');
  return data;
}

// ============================================================================
// ONBOARDING STATUS
// ============================================================================

export interface TenantOnboarding {
  tenant_id: string;
  tenant_name: string;
  steps_completed: string[];
  total_steps: number;
  completion_percentage: number;
  last_activity?: string;
}

export async function fetchTenantsOnboardingStatus(): Promise<TenantOnboarding[]> {
  const { data } = await backendApi.get<TenantOnboarding[]>('/platform/onboarding-status');
  return data;
}

// ============================================================================
// CUSTOM REPORTS
// ============================================================================

export interface ReportDefinition {
  id: string;
  name: string;
  description?: string;
  query_type: string;
  parameters: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export async function fetchCustomReports(): Promise<ReportDefinition[]> {
  const { data } = await backendApi.get<ReportDefinition[]>('/platform/custom-reports');
  return data;
}

export async function saveCustomReport(report: ReportDefinition): Promise<ReportDefinition> {
  const { data } = await backendApi.post<ReportDefinition>('/platform/custom-reports', report);
  return data;
}

export async function deleteCustomReport(reportId: string): Promise<void> {
  await backendApi.delete(`/platform/custom-reports/${reportId}`);
}

// ============================================================================
// CUSTOM REPORT EXECUTION
// ============================================================================

export interface CustomReportResult {
  columns: string[];
  rows: Record<string, unknown>[];
  total_rows: number;
  execution_time_ms: number;
}

export async function runCustomReport(
  reportId: string,
  parameters?: Record<string, unknown>
): Promise<CustomReportResult> {
  const { data } = await backendApi.post<CustomReportResult>(
    `/platform/custom-reports/${reportId}/run`,
    { parameters }
  );
  return data;
}