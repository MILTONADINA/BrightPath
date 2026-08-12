/**
 * Platform API — Tenant Directory, Audit Logs, Onboarding, Custom Reports
 */

import { backendApi } from '../backend-api-client';
import type { AuditLogEntry, Tenant } from './types';
import { fetchAllPlatformTenantRows } from './tenant-pages';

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
  const { data } = await backendApi.patch<{ success: boolean }>(
    `/platform/tenants/${tenantId}`,
    { status: 'suspended' }
  );
  return data;
}

export async function activateTenant(tenantId: string): Promise<{ success: boolean }> {
  const { data } = await backendApi.patch<{ success: boolean }>(
    `/platform/tenants/${tenantId}`,
    { status: 'active' }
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
    `/platform/tenants/${tenantId}/principal-user`
  );
  return data;
}

// ============================================================================
// UNIQUE PLATFORM EXPORTS
// ============================================================================

export async function fetchTenantsWithPlans(): Promise<Tenant[]> {
  const tenants = await fetchAllPlatformTenantRows<Tenant>();
  return tenants.map((tenant) => ({
    ...tenant,
    plan: tenant.subscription_tier ?? tenant.plan,
  }));
}

// ============================================================================
// BULK TENANT OPERATIONS (platform admin)
// ============================================================================

export interface BulkEmailResult {
  tenantsTargeted: number;
  recipients: number;
  queued: number;
}

export async function bulkEmailTenants(
  tenantIds: string[],
  subject: string,
  body: string
): Promise<BulkEmailResult> {
  const { data } = await backendApi.post<BulkEmailResult>('/platform/bulk/email', {
    tenantIds,
    subject,
    body,
  });
  return data;
}

export async function bulkUpgradeTenantPlan(
  tenantIds: string[],
  tier: string
): Promise<{ upgraded: number }> {
  const { data } = await backendApi.post<{ upgraded: number }>('/platform/bulk/plan', {
    tenantIds,
    tier,
  });
  return data;
}

export async function bulkRolloutFeature(
  tenantIds: string[],
  feature: string,
  enabled: boolean
): Promise<{ affected: number }> {
  const { data } = await backendApi.post<{ affected: number }>('/platform/bulk/feature', {
    tenantIds,
    feature,
    enabled,
  });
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
  const { data } = await backendApi.get<FilteredAuditLogEntry[]>('/platform/audit-logs/search', {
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

export async function deleteCustomReport(_reportId: string): Promise<void> {
  // No custom_reports table exists: GET /platform/custom-reports intentionally
  // returns []. A DELETE would 404, so this is a no-op until a custom_reports
  // table + CRUD endpoints are introduced (BLOCKED migration in the
  // org_billing API-drift sweep).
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
