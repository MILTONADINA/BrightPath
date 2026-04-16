/**
 * Tenant Analytics, CRM, Tenant Counts, Usage Quotas hooks
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { logAuditEvent } from "@/lib/audit/auditLogger";
import { requirePermission } from "@/lib/authorization/checkPermissions";

// ============================================================================
// TENANT ANALYTICS HOOKS
// ============================================================================

export function useTenantAnalyticsComparison() {
  return useQuery({
    queryKey: ["tenant-analytics-comparison"],
    queryFn: async () => {
      const { fetchTenantAnalyticsComparison } = await import("@/lib/api/platform");
      return fetchTenantAnalyticsComparison();
    },
    staleTime: 5 * 60 * 1000,
  });
}

// ============================================================================
// TENANT CRM HOOKS
// ============================================================================

export function useTenantCRMData() {
  return useQuery({
    queryKey: ["platform-tenant-crm"],
    queryFn: async () => {
      const { fetchTenantCRMData } = await import("@/lib/api/platform");
      return fetchTenantCRMData();
    },
    staleTime: 5 * 60 * 1000,
  });
}

export function useSaveTenantCRM() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (tenant: import("@/lib/api/platform").TenantCRM) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "manage", "crm", tenant.id);

      const { saveTenantCRMData } = await import("@/lib/api/platform");
      await saveTenantCRMData(tenant);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "crm.updated",
        entityType: "tenant_crm",
        entityId: tenant.id,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["platform-tenant-crm"] });
      toast.success("Saved");
    },
    onError: (error: Error) => {
      toast.error(`Failed to save: ${error.message}`);
    },
  });
}

// ============================================================================
// TENANT COUNTS BY LEVEL
// ============================================================================

export function useTenantCountsByLevel() {
  return useQuery({
    queryKey: ["platform-tenant-counts-by-level"],
    queryFn: async () => {
      const { fetchTenantCountsByLevel } = await import("@/lib/api/platform");
      return fetchTenantCountsByLevel();
    },
    staleTime: 60 * 60 * 1000,
  });
}

// ============================================================================
// USAGE QUOTAS HOOKS
// ============================================================================

export function useUsageQuotasData() {
  return useQuery({
    queryKey: ["platform-usage-quotas"],
    queryFn: async () => {
      const { fetchUsageQuotasData } = await import("@/lib/api/platform");
      return fetchUsageQuotasData();
    },
    staleTime: 5 * 60 * 1000,
  });
}
