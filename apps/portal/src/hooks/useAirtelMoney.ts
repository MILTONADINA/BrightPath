import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as financialApi from "@/lib/api/financial";
import { toast } from "sonner";
import { getConfig } from "@/lib/config";
import { getErrorMessage } from "@/lib/error-utils";
import { useAuth } from "@/contexts/AuthContext";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";

export function useInitiateAirtelPayment() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    // INV-MONEY-002: MobileMoneyInitiateDto.amount is @IsExactMoney — an exact
    // decimal string, never a JSON number.
    mutationFn: async ({ invoiceId, phoneNumber, amount }: { invoiceId: string; phoneNumber: string; amount: string }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "payments");
      // reference is the idempotency key the backend persists as
      // payment_reference/receipt_number and the gateway echoes back to the
      // webhook — must be present (DTO @IsNotEmpty) and stably unique.
      const reference = `airtel-${invoiceId}-${crypto.randomUUID()}`;
      const result = await financialApi.initiateAirtelPayment(invoiceId, phoneNumber, amount, reference);
      // The backend derives settlement currency from the invoice. Do not stamp
      // a client default into the audit record and contradict the real charge.
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "airtel_payment.initiated", entityType: "payment", details: { invoiceId, amount, phoneNumber: phoneNumber.slice(-4) } });
      return result;
    },
    onSuccess: async (data) => {
      await queryClient.invalidateQueries({ queryKey: ["payments"] });
      await queryClient.invalidateQueries({ queryKey: ["invoices"] });
      if (data?.success) {
        toast.success("Airtel Money payment request sent! Please check your phone.");
      } else {
        // The backend answers 200 with `{ success: false, error_message }` on a
        // domain failure ("Gateway not configured", "Invalid amount", "Payment
        // already pending for invoice"), by design — so react-query's onError
        // never runs. This branch read `data.error`, a field the envelope has
        // never carried, and an UNCONDITIONAL else is what makes a missing or
        // renamed message impossible to swallow.
        toast.error(data?.error_message ?? "Payment request failed. Please try again.");
      }
    },
    onError: (error: unknown) => {
      const errorMessage = getErrorMessage(error);
      if (errorMessage.includes("not configured") || errorMessage.includes("AIRTEL_NOT_CONFIGURED")) toast.error("Airtel Money is not configured. Please contact your school administrator.");
      else if (errorMessage.includes("timeout") || errorMessage.includes("TIMEOUT")) toast.error("Payment request timed out. Please try again.");
      else if (errorMessage.includes("network") || errorMessage.includes("NETWORK")) toast.error("Network error. Please check your connection and try again.");
      else toast.error(errorMessage);
    },
  });
}

export function useAirtelPaymentStatus(paymentId: string | null) {
  const config = getConfig();
  return useQuery({
    queryKey: ["airtel-payment-status", paymentId],
    queryFn: async () => { if (!paymentId) return null; const data = await financialApi.getPaymentById(paymentId); if (!data) throw new Error("Payment not found"); return data; },
    enabled: !!paymentId,
    refetchInterval: (query) => { const status = query.state.data?.status; return status === "pending" ? (config.payment.mpesa.pollInterval || 3000) : false; },
  });
}
