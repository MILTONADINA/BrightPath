/**
 * Payment Plans Hook
 * Manages installment payment plans for students
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import * as financialApi from "@/lib/api/financial";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/useToast";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";

// Re-export types from API
export type { PaymentPlan } from "@/lib/api/financial";

export function usePaymentPlans(studentId?: string) {
  const { profile } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: plans, isLoading, error } = useQuery({
    queryKey: ["payment-plans", studentId, profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];
      // The manager needs persisted installment rows to calculate progress.
      // The summary endpoint deliberately omits that schedule, so use the
      // detailed tenant-wide endpoint unless this query is student-scoped.
      return studentId
        ? financialApi.fetchPaymentPlans(studentId)
        : financialApi.fetchPaymentPlansWithDetails();
    },
    enabled: !!profile?.tenant_id,
  });

  const createMutation = useMutation({
    // Aligned to CreatePaymentPlanInput (camelCase) — the backend
    // CreatePaymentPlanDto rejects snake_case/unknown keys under the global
    // ValidationPipe (whitelist + forbidNonWhitelisted), and tenant_id is
    // resolved server-side from req.user, never sent by the portal.
    mutationFn: async (planData: financialApi.CreatePaymentPlanInput) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      // Authorization check
      await requirePermission(profile.id, "create", "payments");

      const result = await financialApi.createPaymentPlan(planData);

      // Audit log
      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "payment_plan.created",
        entityType: "payment_plan",
        entityId: result?.id,
        details: { studentId: planData.studentId, totalAmount: planData.totalAmount, numInstallments: planData.installmentsCount },
      });

      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["payment-plans"] });
      toast({
        title: "Payment plan created",
        description: "Installment schedule has been set up successfully.",
      });
    },
    onError: (error: unknown) => {
      toast({
        title: "Failed to create payment plan",
        description: (error instanceof Error ? error.message : String(error)),
        variant: "destructive",
      });
    },
  });

  // NOTE: per-installment payment recording lives in PaymentPlansTab's own
  // mutation. The former recordPayment here read plan.installments_paid /
  // plan.num_installments — fields the PaymentPlan API shape does not carry —
  // yielding NaN and mis-ordered updatePaymentPlanProgress args. It had no UI
  // consumer, so it is removed rather than patched.

  return {
    plans: plans || [],
    isLoading,
    error,
    createPlan: createMutation.mutate,
    isCreating: createMutation.isPending,
  };
}
