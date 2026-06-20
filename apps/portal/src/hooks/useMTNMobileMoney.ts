import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as financialApi from "@/lib/api/financial";
import { toast } from "sonner";
import { getConfig } from "@/lib/config";
import { getErrorMessage } from "@/lib/error-utils";
import { useAuth } from "@/contexts/AuthContext";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";

export function useInitiateMTNPayment() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({ invoiceId, phoneNumber, amount, currency = "UGX" }: { invoiceId: string; phoneNumber: string; amount: number; currency?: string }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "payments");
      // reference is the idempotency key the backend persists as
      // payment_reference/receipt_number and the gateway echoes back to the
      // webhook — must be present (DTO @IsNotEmpty) and stably unique.
      const reference = `mtn-${invoiceId}-${crypto.randomUUID()}`;
      const result = await financialApi.initiateMTNPayment(invoiceId, phoneNumber, amount, reference);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "mtn_payment.initiated", entityType: "payment", details: { invoiceId, amount, phoneNumber: phoneNumber.slice(-4), currency } });
      return result;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["payments"] });
      queryClient.invalidateQueries({ queryKey: ["invoices"] });
      if (data?.success) toast.success("MTN Mobile Money payment request sent! Please check your phone.");
      else if (data?.error) toast.error(data.error);
    },
    onError: (error: unknown) => {
      const errorMessage = getErrorMessage(error);
      if (errorMessage.includes("not configured") || errorMessage.includes("MTN_NOT_CONFIGURED")) toast.error("MTN Mobile Money is not configured. Please contact your school administrator.");
      else if (errorMessage.includes("timeout") || errorMessage.includes("TIMEOUT")) toast.error("Payment request timed out. Please try again.");
      else if (errorMessage.includes("network") || errorMessage.includes("NETWORK")) toast.error("Network error. Please check your connection and try again.");
      else toast.error(errorMessage);
    },
  });
}

export function useMTNPaymentStatus(paymentId: string | null) {
  const config = getConfig();
  return useQuery({
    queryKey: ["mtn-payment-status", paymentId],
    queryFn: async () => { if (!paymentId) return null; const data = await financialApi.getPaymentById(paymentId); if (!data) throw new Error("Payment not found"); return data; },
    enabled: !!paymentId,
    refetchInterval: (query) => { const status = query.state.data?.status; return status === "pending" ? (config.payment.mpesa.pollInterval || 3000) : false; },
  });
}
