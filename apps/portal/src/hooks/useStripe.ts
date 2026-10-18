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
      // INV-MONEY-002: StripeIntentDto.amount is @IsExactMoney — an exact
      // decimal string. Callers pass the user's typed text or a ledger-derived
      // balance already normalized with `normalizeExactMoney`.
      amount: string;
    }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      // Authorization check
      await requirePermission(profile.id, "create", "payments");

      // Create payment intent via edge function
      const data = await financialApi.createStripePaymentIntent(invoiceId, amount);
      if (!data?.clientSecret || !data?.paymentIntentId || !data?.publishableKey) {
        throw new Error("Stripe did not return a usable payment intent");
      }

      // Audit log
      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "stripe_payment.initiated",
        entityType: "payment",
        entityId: data.paymentIntentId,
        details: { invoiceId, amount, paymentIntentId: data.paymentIntentId },
      });

      return {
        success: true,
        clientSecret: data.clientSecret,
        paymentIntentId: data.paymentIntentId,
        publishableKey: data.publishableKey,
        // OUR payments row id. Status tracking must use this, not the Stripe
        // `pi_…` id: GET /finance/payments/:id is behind a ParseUUIDPipe.
        paymentId: data.paymentId,
        // The unit the intent was actually raised in (the invoice's own
        // currency). Dropping it here is what left the card-confirmation UI
        // with nothing to label the amount with but a "KES" literal.
        currency: data.currency,
      };
    },
    onSuccess: async (data) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["payments"] }),
        queryClient.invalidateQueries({ queryKey: ["invoices"] }),
      ]);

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
