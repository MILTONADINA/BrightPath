/**
 * Platform API — Dashboard, API Keys, Changelog, Maintenance, HOD Audit, Metrics
 */

import { backendApi } from '../backend-api-client';
import { fetchAllPlatformTenantRows } from './tenant-pages';
import { normalizePaymentIssues, normalizePlatformMetrics } from './dashboard-money-response';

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
  /** Server-computed: false until a request guard consumes these records. */
  authenticates_requests: boolean;
}

export async function fetchApiKeys(): Promise<ApiKey[]> {
  const { data } = await backendApi.get<ApiKey[]>('/platform/api-keys');
  return data;
}

export async function saveApiKeys(keys: ApiKey[]): Promise<void> {
  void keys;
  throw new Error('Platform API-key changes are unavailable until server-side credential authentication is implemented');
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
  throw new Error('Changelog publishing is unavailable until durable CRUD endpoints are implemented');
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
  total_tenants: number; active_tenants: number;
  total_students: number; total_staff: number;
  total_revenue: string;
  total_revenue_currency: string;
  total_revenue_by_currency: Array<{ currency: string; revenue: string }>;
  total_revenue_unconverted_currencies: string[];
  mrr: string; arr: string;
  churn_rate: number | null;
  growth_rate: number | null;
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
  amount: string;
  currency: string;
  due_date: string;
  days_overdue?: number;
}

export interface QuotaBreach {
  tenant_id: string;
  tenant_name: string;
  /** Entitlement counter that breached (e.g. "students", "staff", "storage_gb", "sms"). */
  counter_key: string;
  current_value: number;
  limit_value: number;
}

/** Server-side window on GET /platform/quota-breaches. */
export const QUOTA_BREACH_RESULT_CAP = 50;

/**
 * Per-plan quota limits. Persisted as a platform-settings JSON value under the
 * `plan_quotas` key (GET/PUT /platform/settings/plan_quotas) — the same key the
 * Usage Quotas "Save Quotas" button writes to.
 */
export interface PlanQuota {
  plan_tier: string;
  max_students: number;
  max_staff: number;
  max_storage_gb: number;
  max_sms_monthly: number;
  max_api_calls_daily: number;
}

/** One tenant's live resource consumption, as rendered by the Tenant Usage tab. */
export interface TenantUsageRow {
  tenant_id: string;
  tenant_name: string;
  plan_tier: string;
  students_used: number;
  students_limit: number;
  staff_used: number;
  staff_limit: number;
  storage_used_gb: number;
  storage_limit_gb: number;
  sms_used: number;
  sms_limit: number;
}

export interface UsageQuotasData {
  /** Editable plan-tier limits, from the `plan_quotas` settings store. */
  quotas: PlanQuota[];
  /** Tenants currently over a quota, derived from real breach telemetry. */
  usage: TenantUsageRow[];
  /** True when the source window filled; additional breach rows/tenants may exist. */
  breachFeedCapped: boolean;
}

export async function fetchPlatformMetrics(): Promise<PlatformMetrics> {
  const { data } = await backendApi.get<unknown>('/platform/metrics');
  return normalizePlatformMetrics(data);
}

export async function fetchPlatformTenantsList(
  searchQuery?: string
): Promise<TenantRow[]> {
  return fetchAllPlatformTenantRows<TenantRow>(searchQuery);
}

export async function fetchPaymentIssues(): Promise<PaymentIssuesData[]> {
  const { data } = await backendApi.get<unknown>('/platform/payment-issues');
  return normalizePaymentIssues(data);
}

export async function fetchQuotaBreaches(): Promise<QuotaBreach[]> {
  const { data } = await backendApi.get<QuotaBreach[]>('/platform/quota-breaches');
  return data;
}

// ============================================================================
// USAGE QUOTAS (plan limits + live tenant usage)
// ============================================================================

/** Maps an entitlement counter_key onto the TenantUsageRow used/limit fields. */
const QUOTA_COUNTER_FIELDS: Record<
  string,
  { used: keyof TenantUsageRow; limit: keyof TenantUsageRow }
> = {
  students: { used: 'students_used', limit: 'students_limit' },
  students_count: { used: 'students_used', limit: 'students_limit' },
  staff: { used: 'staff_used', limit: 'staff_limit' },
  staff_count: { used: 'staff_used', limit: 'staff_limit' },
  storage_gb: { used: 'storage_used_gb', limit: 'storage_limit_gb' },
  storage: { used: 'storage_used_gb', limit: 'storage_limit_gb' },
  sms: { used: 'sms_used', limit: 'sms_limit' },
  sms_monthly: { used: 'sms_used', limit: 'sms_limit' },
};

function emptyUsageRow(b: QuotaBreach, planTier: string): TenantUsageRow {
  return {
    tenant_id: b.tenant_id,
    tenant_name: b.tenant_name,
    plan_tier: planTier,
    students_used: 0,
    students_limit: 0,
    staff_used: 0,
    staff_limit: 0,
    storage_used_gb: 0,
    storage_limit_gb: 0,
    sms_used: 0,
    sms_limit: 0,
  };
}

/**
 * Real data source for the Usage Quotas admin page. Combines two live backends:
 *  - `quotas` from the `plan_quotas` settings store (editable per-plan limits)
 *  - `usage`  derived from `/platform/quota-breaches` — one row per tenant that
 *             is currently over a quota, with only the breached counter's
 *             used/limit populated (other fields use 0/0 as "not reported").
 *
 * Returns an honest empty `quotas` array when the key was never written. The UI
 * offers an explicit template action but never hydrates the editor implicitly.
 */
export async function fetchUsageQuotasData(): Promise<UsageQuotasData> {
  const [storedQuotas, breaches] = await Promise.all([
    backendApi
      .get<PlanQuota[] | null>('/platform/settings/plan_quotas')
      .then((r) => r.data),
    fetchQuotaBreaches(),
  ]);

  const byTenant = new Map<string, TenantUsageRow>();
  for (const b of breaches) {
    const row = byTenant.get(b.tenant_id) ?? emptyUsageRow(b, '');
    const fields = QUOTA_COUNTER_FIELDS[b.counter_key];
    if (fields) {
      (row[fields.used] as number) = b.current_value;
      (row[fields.limit] as number) = b.limit_value;
    }
    byTenant.set(b.tenant_id, row);
  }

  return {
    quotas: Array.isArray(storedQuotas) ? storedQuotas : [],
    usage: Array.from(byTenant.values()),
    // INV-TRUTH-004: preserve source-window completeness before grouping
    // multiple counter breaches into one tenant row; byTenant.size cannot tell.
    breachFeedCapped: breaches.length === QUOTA_BREACH_RESULT_CAP,
  };
}
