import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as financialApi from "@/lib/api/financial";
import { toast } from "sonner";
import { getConfig } from "@/lib/config";
import { getErrorMessage } from "@/lib/error-utils";
import { useAuth } from "@/contexts/AuthContext";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";

export function useInitiateStripePayment() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({
      invoiceId,
      amount,
    }: {
      invoiceId: string;
      amount: number;
    }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      // Authorization check
      await requirePermission(profile.id, "create", "payments");

      // Create payment intent via edge function
      const data = await financialApi.createStripePaymentIntent(invoiceId, amount);

      // Confirm the invoice exists (getInvoiceTenantId returns the tenant id
      // string, or null when the invoice is missing/out of tenant). The backend
      // derives tenant from the JWT/invoice for the pending-payment call, so we
      // only need the not-found guard here.
      const tenantId = await financialApi.getInvoiceTenantId(invoiceId);
      if (!tenantId) {
        throw new Error("Invoice not found");
      }

      // Create pending payment record (returns the new payment id string)
      const paymentId = await financialApi.createPendingPayment({
        invoiceId,
        amount,
        paymentIntentId: data?.payment_intent_id || `STRIPE-${Date.now()}`,
      });

      // Audit log
      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "stripe_payment.initiated",
        entityType: "payment",
        entityId: paymentId,
        details: { invoiceId, amount, paymentIntentId: data?.payment_intent_id },
      });

      return {
        success: true,
        paymentId,
        clientSecret: data?.client_secret,
        checkoutUrl: data?.checkout_url,
        paymentIntentId: data?.payment_intent_id,
      };
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["payments"] });
      queryClient.invalidateQueries({ queryKey: ["invoices"] });

      if (data?.success) {
        toast.success("Payment intent created. Please complete the payment.");
      }
    },
    onError: (error: unknown) => {
      const errorMessage = getErrorMessage(error);

      if (errorMessage.includes("not configured") || errorMessage.includes("STRIPE_NOT_CONFIGURED")) {
        toast.error("Stripe is not configured. Please contact your school administrator.");
      } else {
        toast.error(errorMessage);
      }
    },
  });
}

export function useStripePaymentStatus(paymentId: string | null) {
  const config = getConfig();

  return useQuery({
    queryKey: ["stripe-payment-status", paymentId],
    queryFn: async () => {
      if (!paymentId) return null;
      const data = await financialApi.getPaymentById(paymentId);
      if (!data) throw new Error("Payment not found");
      return data;
    },
    enabled: !!paymentId,
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      return status === "pending" ? (config.payment.mpesa.pollInterval || 3000) : false;
    },
  });
}
