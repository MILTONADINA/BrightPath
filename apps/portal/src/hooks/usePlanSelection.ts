/**
 * Plan Selection Hooks
 * 
 * Hooks for plan selection page
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { logAuditEvent } from "@/lib/audit/auditLogger";
import { 
  fetchPlanDefinitions, 
  upgradeTenantPlan,
  type PlanDefinition,
  type PlanEntitlement
} from "@/lib/api/plans";

// ============================================================================
// TYPES
// ============================================================================

// Re-export types
export type { PlanDefinition, PlanEntitlement };

// ============================================================================
// HOOKS
// ============================================================================

export function usePlanDefinitions() {
  return useQuery({
    queryKey: ["plan-definitions"],
    queryFn: () => fetchPlanDefinitions(),
  });
}

export function useUpgradePlan(_currentPlanId?: string | undefined) {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  return useMutation({
    mutationFn: async ({
      planId,
      planTier,
      billingCycle,
    }: {
      planId: string;
      planTier: string;
      billingCycle: "monthly" | "yearly";
    }) => {
      if (!profile?.tenant_id) throw new Error("No tenant found");

      // The backend (/organization/plan/upgrade) takes the plan_catalog UUID
      // and derives the tenant from the JWT.
      const newPlan = await upgradeTenantPlan(planId, billingCycle);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "plan.upgraded",
        entityType: "tenant_plan",
        entityId: newPlan?.id ?? planId,
        details: { planTier, billingCycle },
      });

      return newPlan;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tenant-plan"] });
      queryClient.invalidateQueries({ queryKey: ["entitlements"] });
      toast.success("Plan updated successfully");
      navigate("/");
    },
    onError: (error: Error) => {
      toast.error(`Failed to update plan: ${error.message}`);
    },
  });
}
