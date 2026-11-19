import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  fetchPlatformDashboardTenants,
  fetchPlatformPaymentIssues,
  fetchQuotaBreaches,
  fetchSystemHealth,
  type PlatformDashboardTenant,
} from "@/lib/api/platform";

export interface TenantRow {
  id: string;
  name: string | null;
  type: string;
  subscription_plan: string | null;
  student_count: number;
  status: string;
  created_date: string;
}

export function usePlatformDashboardData() {
  const [searchQuery, setSearchQuery] = useState("");

  // Feature 37 FR-002: the operator never receives school content, and
  // GET /platform/dashboard/metrics is closed to every role because its
  // revenue sums schools' fee payments. The dashboard is built only from
  // control-plane reads (tenant registry, payment issues, quotas, health).
  const {
    data: tenantsList,
    isLoading: tenantsLoading,
    error: tenantsError,
  } = useQuery({
    queryKey: ["platform-tenants-list", searchQuery],
    queryFn: async (): Promise<TenantRow[]> => {
      const tenants = await fetchPlatformDashboardTenants(searchQuery || undefined);
      return tenants.map((t: PlatformDashboardTenant) => ({
        id: t.id,
        name: t.name,
        type: t.type,
        subscription_plan: t.subscription_plan,
        student_count: t.student_count,
        status: t.status,
        created_date: t.created_date,
      }));
    },
  });

  const {
    data: paymentIssues,
    isLoading: paymentIssuesLoading,
    error: paymentIssuesError,
    refetch: refetchPaymentIssues,
  } = useQuery({
    queryKey: ["platform-payment-issues"],
    queryFn: () => fetchPlatformPaymentIssues(),
  });

  const {
    data: quotaBreaches,
    isLoading: quotaBreachesLoading,
    error: quotaBreachesError,
    refetch: refetchQuotaBreaches,
  } = useQuery({
    queryKey: ["platform-quota-breaches"],
    queryFn: fetchQuotaBreaches,
  });

  const {
    data: systemHealth,
    isLoading: systemHealthLoading,
    error: systemHealthError,
    refetch: refetchSystemHealth,
  } = useQuery({
    queryKey: ["system-health"],
    queryFn: fetchSystemHealth,
    refetchInterval: 60_000,
  });

  const isLoading = tenantsLoading;
  const criticalError = tenantsError;

  return {
    searchQuery,
    setSearchQuery,
    tenantsList,
    paymentIssues,
    paymentIssuesLoading,
    paymentIssuesError,
    refetchPaymentIssues,
    quotaBreaches,
    quotaBreachesLoading,
    quotaBreachesError,
    refetchQuotaBreaches,
    systemHealth,
    systemHealthLoading,
    systemHealthError,
    refetchSystemHealth,
    isLoading,
    criticalError,
  };
}
