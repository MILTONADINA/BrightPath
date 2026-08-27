import { backendApi } from './backendApi';
import {
  requireExactWireMoney,
  requireRecord,
} from './platform/exact-response';

export interface SubscriptionMetrics {
  totalTenants: number;
  activeTenants: number;
  totalRevenue: string;
  monthlyRecurringRevenue: string;
  churnRate: number | null;
  growthRate: number | null;
}

/** Raw snake_case shape returned by the backend GET /platform/metrics endpoint. */
function requireMetricNumber(value: unknown, field: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new Error(`${field} is not a finite metric`);
  }
  return value;
}

export const vendorService = {
  /**
   * Fetch vendor/platform metrics via backend API.
   * The backend returns snake_case keys; map them to the camelCase
   * SubscriptionMetrics shape the UI consumes.
   * Migrated from direct supabase.rpc('get_vendor_metrics').
   */
  async fetchVendorMetrics(): Promise<SubscriptionMetrics> {
    const { data } = await backendApi.get<unknown>('/platform/metrics');
    const row = requireRecord(data, 'vendor metrics response');
    return {
      totalTenants: requireMetricNumber(row.total_tenants, 'total_tenants'),
      activeTenants: requireMetricNumber(row.active_tenants, 'active_tenants'),
      totalRevenue: requireExactWireMoney(row.total_revenue, 'total_revenue'),
      monthlyRecurringRevenue: requireExactWireMoney(row.mrr, 'mrr'),
      churnRate: row.churn_rate === null
        ? null
        : requireMetricNumber(row.churn_rate, 'churn_rate'),
      growthRate: row.growth_rate === null
        ? null
        : requireMetricNumber(row.growth_rate, 'growth_rate'),
    };
  },
};
