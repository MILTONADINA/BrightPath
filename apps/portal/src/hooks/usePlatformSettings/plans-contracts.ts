/**
 * Contract Overrides and Plan Catalog hooks
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { logAuditEvent } from "@/lib/audit/auditLogger";
import { requirePermission } from "@/lib/authorization/checkPermissions";

// ============================================================================
// CONTRACT OVERRIDES HOOKS
// ============================================================================

export function useAllTenantsList() {
  return useQuery({
    queryKey: ["all-tenants"],
    queryFn: async () => {
      const { fetchTenantsForAdmin } = await import("@/lib/api/contractOverrides");
      return fetchTenantsForAdmin();
    },
    staleTime: 5 * 60 * 1000,
  });
}

export function useContractOverrides(tenantId: string) {
  return useQuery({
    queryKey: ["contract-overrides", tenantId],
    queryFn: async () => {
      const { fetchContractOverrides } = await import("@/lib/api/contractOverrides");
      return fetchContractOverrides(tenantId);
    },
    enabled: !!tenantId,
    staleTime: 5 * 60 * 1000,
  });
}

export function useCreateContractOverride() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (override: {
      tenant_id: string;
      feature_key: string;
      is_enabled: boolean;
      override_value: number | null;
      reason: string | null;
      expires_at: string | null;
    }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "manage", "contract", override.tenant_id);

      const { createContractOverride } = await import("@/lib/api/contractOverrides");
      await createContractOverride(override);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "contract.override_created",
        entityType: "contract_override",
        entityId: override.feature_key,
        details: { tenant_id: override.tenant_id },
      });
    },
    onSuccess: () => {
      toast.success("Override created successfully");
      void queryClient.invalidateQueries({ queryKey: ["contract-overrides"] });
    },
    onError: (error: Error) => {
      toast.error(`Failed to create override: ${error.message}`);
    },
  });
}

// ============================================================================
// PLAN CATALOG HOOKS
// ============================================================================

export function usePlanCatalog() {
  return useQuery({
    queryKey: ["plan-catalog"],
    queryFn: async () => {
      const { fetchPlanCatalog } = await import("@/lib/api/platform");
      return fetchPlanCatalog();
    },
    staleTime: 60 * 60 * 1000,
  });
}

export function usePlanFeatures() {
  return useQuery({
    queryKey: ["plan-features"],
    queryFn: async () => {
      const { fetchPlanFeatures } = await import("@/lib/api/platform");
      return fetchPlanFeatures();
    },
    staleTime: 60 * 60 * 1000,
  });
}

export function useDeletePlanCatalogItem() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (planId: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "manage", "plan_catalog");

      const { deletePlanCatalogItem } = await import("@/lib/api/platform");
      await deletePlanCatalogItem(planId);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "plan.deleted",
        entityType: "plan_catalog_item",
        entityId: planId,
      });
    },
    onSuccess: () => {
      toast.success("Plan deleted");
      void queryClient.invalidateQueries({ queryKey: ["plan-catalog"] });
    },
    onError: (error: Error) => {
      toast.error(`Failed to delete: ${error.message}`);
    },
  });
}
