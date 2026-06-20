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

  const { data: plans, isLoading } = useQuery({
    queryKey: ["payment-plans", studentId, profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];
      // fetchPaymentPlans(studentId?) derives tenant from the JWT — passing
      // tenant_id as the leading arg pushed studentId out of its slot.
      return financialApi.fetchPaymentPlans(studentId);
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

  const recordPaymentMutation = useMutation({
    mutationFn: async ({ planId, amount }: { planId: string; amount: number }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      // Authorization check
      await requirePermission(profile.id, "update", "payments", planId);

      const plan = plans?.find(p => p.id === planId);
      if (!plan) throw new Error("Plan not found");

      const newInstallmentsPaid = plan.installments_paid + 1;
      const newStatus: financialApi.PaymentPlan['status'] = 
        newInstallmentsPaid >= plan.num_installments ? 'completed' : 'active';

      const result = await financialApi.updatePaymentPlanProgress(planId, newInstallmentsPaid, newStatus);

      // Audit log
      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "payment_plan.payment_recorded",
        entityType: "payment_plan",
        entityId: planId,
        details: { amount, installmentNumber: newInstallmentsPaid, newStatus },
      });

      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["payment-plans"] });
      toast({
        title: "Payment recorded",
        description: "Installment payment has been logged.",
      });
    },
    onError: (error: unknown) => {
      toast({
        title: "Failed to record payment",
        description: (error instanceof Error ? error.message : String(error)),
        variant: "destructive",
      });
    },
  });

  return {
    plans: plans || [],
    isLoading,
    createPlan: createMutation.mutate,
    recordPayment: recordPaymentMutation.mutate,
    isCreating: createMutation.isPending,
    isRecording: recordPaymentMutation.isPending,
  };
}
