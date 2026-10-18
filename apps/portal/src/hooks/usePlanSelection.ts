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
import { createSubscriptionStripeIntent } from "@/lib/api/financial/subscription-payment-initiation";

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
      const change = await upgradeTenantPlan(planId, billingCycle);

      if (change.kind === "checkout") {
        // Nest derives amount/currency from the caller's tenant invoice and
        // returns the matching browser key in the same response; display
        // fields and a separately sampled provider configuration are never
        // trusted.
        const intent = await createSubscriptionStripeIntent(change.invoice_id);
        if (!intent?.client_secret) {
          throw new Error("Payment provider did not return a checkout session");
        }
        await logAuditEvent({
          userId: profile.id,
          tenantId: profile.tenant_id,
          action: "plan.checkout_started",
          entityType: "subscription_invoice",
          entityId: change.invoice_id,
          details: { planTier, billingCycle },
        });
        return {
          ...change,
          client_secret: intent.client_secret,
          publishable_key: intent.publishable_key,
        };
      }

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "plan.upgraded",
        entityType: "tenant_plan",
        entityId: change.subscription?.id ?? planId,
        details: { planTier, billingCycle },
      });

      return change;
    },
    onSuccess: async (change) => {
      await queryClient.invalidateQueries({ queryKey: ["tenant-plan"] });
      await queryClient.invalidateQueries({ queryKey: ["entitlements"] });
      if (change.kind === "checkout") {
        toast.info("Complete payment to activate this plan");
      } else {
        toast.success("Plan updated successfully");
        void navigate("/"); // void: navigate does not reject
      }
    },
    onError: (error: Error) => {
      toast.error(`Failed to update plan: ${error.message}`);
    },
  });
}
