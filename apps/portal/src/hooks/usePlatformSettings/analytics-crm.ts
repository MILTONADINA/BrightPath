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
      // Persisted under the `tenant_crm` platform-settings key (real GET/PUT
      // /platform/settings/:key). The old fetchTenantCRMData existed only as a
      // test mock, so this page always errored at runtime.
      const { fetchPlatformSettingsValue } = await import("@/lib/api/platform");
      const rows =
        await fetchPlatformSettingsValue<
          import("@/lib/api/platform").TenantCRM[]
        >("tenant_crm");
      return rows ?? [];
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

      // Upsert (matched by id) into the stored `tenant_crm` array and persist.
      const { updatePlatformSettingsArray } = await import("@/lib/api/platform");
      const existing =
        queryClient.getQueryData<import("@/lib/api/platform").TenantCRM[]>([
          "platform-tenant-crm",
        ]) ?? [];
      await updatePlatformSettingsArray("tenant_crm", existing, tenant);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "crm.updated",
        entityType: "tenant_crm",
        entityId: tenant.id,
      });
    },
    onSuccess: () => {
      toast.success("Saved");
      return queryClient.invalidateQueries({ queryKey: ["platform-tenant-crm"] });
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
