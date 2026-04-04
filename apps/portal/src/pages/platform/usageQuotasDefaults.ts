/**
 * Default quota values and utility functions for UsageQuotasManager
 */
import type { PlanQuota } from "@/lib/api/platform";

export const DEFAULT_QUOTAS: PlanQuota[] = [
  { plan_tier: "starter", max_students: 100, max_staff: 10, max_storage_gb: 5, max_sms_monthly: 500, max_api_calls_daily: 1000 },
  { plan_tier: "basic", max_students: 500, max_staff: 50, max_storage_gb: 25, max_sms_monthly: 2000, max_api_calls_daily: 5000 },
  { plan_tier: "professional", max_students: 2000, max_staff: 200, max_storage_gb: 100, max_sms_monthly: 10000, max_api_calls_daily: 20000 },
  { plan_tier: "enterprise", max_students: -1, max_staff: -1, max_storage_gb: 500, max_sms_monthly: 50000, max_api_calls_daily: 100000 },
];

export function getUsagePercent(used: number, limit: number): number {
  if (limit === -1) return 0;
  return Math.min(100, Math.round((used / limit) * 100));
}

export function getUsageColor(percent: number): string {
  if (percent >= 90) return "text-red-600";
  if (percent >= 70) return "text-yellow-600";
  return "text-green-600";
}
