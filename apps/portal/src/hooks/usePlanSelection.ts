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
import { createStripePaymentIntent } from "@/lib/services/edgeFunctionService";
import { getPlatformStripeSettings } from "@/lib/api/payments";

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
        const settings = await getPlatformStripeSettings();
        if (!settings?.enabled || !settings.publishable_key) {
          throw new Error("Card checkout is not currently available");
        }
        // The edge function derives amount/currency from this tenant invoice;
        // these display fields are never trusted as payment authorization.
        const intent = await createStripePaymentIntent({
          invoice_id: change.invoice_id,
        });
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
          publishable_key: settings.publishable_key,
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
    onSuccess: (change) => {
      queryClient.invalidateQueries({ queryKey: ["tenant-plan"] });
      queryClient.invalidateQueries({ queryKey: ["entitlements"] });
      if (change.kind === "checkout") {
        toast.info("Complete payment to activate this plan");
      } else {
        toast.success("Plan updated successfully");
        navigate("/");
      }
    },
    onError: (error: Error) => {
      toast.error(`Failed to update plan: ${error.message}`);
    },
  });
}
