import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as financialApi from "@/lib/api/financial";
import { toast } from "sonner";
import { getConfig } from "@/lib/config";
import { getErrorMessage } from "@/lib/error-utils";
import { useAuth } from "@/contexts/AuthContext";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";
import { mapPaymentStatusToReconcile } from "@/components/ux/ux-provider-outcome";

// Re-export types from API
export type { PaymentRecord } from "@/lib/api/financial";

export function useInitiateMpesaPayment() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (input: financialApi.MpesaPaymentInput) => {
      const { invoiceId, phoneNumber, amount } = input;
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      // Authorization check
      await requirePermission(profile.id, "create", "payments");

      const result = await financialApi.initiateMpesaPayment({ invoiceId, phoneNumber, amount });

      // Audit log
      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "mpesa_payment.initiated",
        entityType: "payment",
        entityId: result?.paymentId,
        details: { invoiceId, amount, phoneNumber: phoneNumber.slice(-4) }, // Only last 4 digits for privacy
      });

      return result;
    },
    onSuccess: (data) => {
      void queryClient.invalidateQueries({ queryKey: ["payments"] });
      void queryClient.invalidateQueries({ queryKey: ["invoices"] });

      if (data?.status === "initiated" || data?.status === "pending") {
        toast.success("M-Pesa prompt sent! Please check your phone.");
      } else if (mapPaymentStatusToReconcile(data) === "NOT_APPLIED") {
        toast.error("M-Pesa request failed.");
      } else {
        // FR-010: an unknown provider status is not a failure; never invite a second charge.
        toast.info("M-Pesa request not confirmed. Check the payment status before trying again.");
      }
    },
    onError: (error: unknown) => {
      toast.error(getErrorMessage(error));
    },
  });
}

export function usePaymentStatus(paymentId: string | null) {
  const config = getConfig();

  return useQuery({
    queryKey: ["payment-status", paymentId],
    queryFn: async () => {
      if (!paymentId) return null;
      const data = await financialApi.getPaymentById(paymentId);
      if (!data) throw new Error("Payment not found");
      return data;
    },
    enabled: !!paymentId,
    refetchInterval: (query) => {
      // Stop polling once payment is complete or failed
      return query.state.data?.status === "pending" ? config.payment.mpesa.pollInterval : false;
    },
  });
}

export function useInvoicePayments(invoiceId: string | undefined) {
  return useQuery({
    queryKey: ["invoice-payments", invoiceId],
    queryFn: async () => {
      if (!invoiceId) return [];
      return financialApi.getPaymentsByInvoice(invoiceId);
    },
    enabled: !!invoiceId,
  });
}
