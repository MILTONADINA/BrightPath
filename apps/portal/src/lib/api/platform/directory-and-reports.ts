/**
 * Platform API — Tenant Directory, Audit Logs, Onboarding, Custom Reports
 */

import { API_OPERATIONS } from '@brightpath/shared/api';
import { backendApi } from '../backend-api-client';
import { withStepUp } from '@/lib/web-session/step-up-broker';
import type { AuditLogEntry, Tenant } from './types';
import { fetchAllPlatformTenantRows } from './tenant-pages';
import { fetchAllFilteredAuditLogs } from './audit-log-pages';

/** The generated path of one published operation, without the transport's /api/v1 prefix. */
const at = (operation: keyof typeof API_OPERATIONS, ...segments: string[]) =>
  segments.reduce<string>((path, segment) => path.replace(/\{[^}]+\}/, () => segment), API_OPERATIONS[operation].path.replace(/^\/api\/v1/, ''));

// ============================================================================
// TENANT DIRECTORY
// ============================================================================

export interface TenantDirectoryEntry {
  id: string;
  name: string;
  slug?: string;
  status: 'active' | 'suspended' | 'pending';
  plan?: string;
  school_count?: number;
  student_count?: number;
  staff_count?: number;
  subscription_end?: string;
  created_at: string;
}

export interface TenantRegistryEntry extends TenantDirectoryEntry {
  admin_email?: string;
  admin_name?: string;
  last_login?: string;
  revenue_mtd?: string;
}

export async function fetchTenantsForDirectory(): Promise<TenantDirectoryEntry[]> {
  return fetchAllPlatformTenantRows<TenantDirectoryEntry>();
}

export async function fetchTenantRegistry(): Promise<TenantRegistryEntry[]> {
  return fetchAllPlatformTenantRows<TenantRegistryEntry>();
}

export async function suspendTenant(tenantId: string): Promise<{ success: boolean }> {
  const { data } = await withStepUp('PLATFORM_TENANT_LIFECYCLE', () => backendApi.patch<{ success: boolean }>(
    at('PlatformTenantsController_updateTenant', tenantId),
    { status: 'suspended' }
  ));
  return data;
}

export async function activateTenant(tenantId: string): Promise<{ success: boolean }> {
  const { data } = await withStepUp('PLATFORM_TENANT_LIFECYCLE', () => backendApi.patch<{ success: boolean }>(
    at('PlatformTenantsController_updateTenant', tenantId),
    { status: 'active' }
  ));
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
    at('PlatformTenantsController_getTenantPrincipalUser', tenantId)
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
  const { data } = await backendApi.post<BulkEmailResult>(at('PlatformBulkController_sendBulkEmail'), {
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
  const { data } = await backendApi.post<{ upgraded: number }>(at('PlatformBulkController_upgradePlan'), {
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
  const { data } = await backendApi.post<{ affected: number }>(at('PlatformBulkController_rolloutFeature'), {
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
  return fetchAllFilteredAuditLogs<FilteredAuditLogEntry>(filters);
}

export async function fetchAuditLogActions(): Promise<string[]> {
  const { data } = await backendApi.get<string[]>(at('PlatformRevenueController_getAuditActions'));
  return data;
}

export async function fetchAuditLogEntityTypes(): Promise<string[]> {
  const { data } = await backendApi.get<string[]>(at('PlatformRevenueController_getAuditEntityTypes'));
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
  const { data } = await backendApi.get<ReportDefinition[]>(at('PlatformInsightsController_getCustomReports'));
  return data;
}

export async function saveCustomReport(_report: ReportDefinition): Promise<ReportDefinition> {
  throw new Error('Custom report authoring is not available. No approved definition or persistence contract exists.');
}

export async function deleteCustomReport(_reportId: string): Promise<void> {
  // No custom_reports table or DELETE operation exists; resolving would report
  // a deletion that did not happen.
  throw new Error('Deleting a custom report is not available. No published operation deletes a definition.');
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
  _reportId: string,
  _parameters?: Record<string, unknown>
): Promise<CustomReportResult> {
  throw new Error('Running a custom report is not available. No published operation executes a report definition.');
}
