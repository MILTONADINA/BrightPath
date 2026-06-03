/**
 * Platform Dashboard Hooks
 */

import { useQuery } from "@tanstack/react-query";
import {
  fetchPlatformMetrics,
  fetchPlatformTenantsList,
  fetchPaymentIssues,
  fetchQuotaBreaches,
  type PlatformMetrics,
  type TenantRow,
  type PaymentIssuesData,
} from "@/lib/api/platform";

export type { PlatformMetrics, TenantRow, PaymentIssuesData };

/**
 * Hook to fetch platform metrics
 */
export function usePlatformMetrics() {
  return useQuery({
    queryKey: ["platform-metrics"],
    queryFn: fetchPlatformMetrics,
  });
}

/**
 * Hook to fetch platform tenants list
 */
export function usePlatformTenantsList(searchQuery?: string) {
  return useQuery({
    queryKey: ["platform-tenants-list", searchQuery],
    queryFn: () => fetchPlatformTenantsList(searchQuery),
  });
}

/**
 * Hook to fetch payment issues
 */
export function usePaymentIssues() {
  return useQuery({
    queryKey: ["platform-payment-issues"],
    queryFn: fetchPaymentIssues,
  });
}

/**
 * Hook to fetch quota breaches
 */
export function useQuotaBreaches() {
  return useQuery({
    queryKey: ["platform-quota-breaches"],
    queryFn: fetchQuotaBreaches,
  });
}
