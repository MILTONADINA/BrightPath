import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { getConfig } from "@/lib/config";
import { getErrorMessage } from "@/lib/error-utils";

export function useInitiateStripePayment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      invoiceId,
      amount,
    }: {
      invoiceId: string;
      amount: number;
    }) => {
      // Create payment intent via edge function
      const { data, error } = await supabase.functions.invoke('create-stripe-payment-intent', {
        body: {
          invoice_id: invoiceId,
          amount: Math.round(amount * 100), // Convert to cents
          currency: 'kes',
        },
      });

      if (error) throw error;
      if (data?.error) {
        throw new Error(data.error);
      }

      // Create pending payment record
      const { data: invoice } = await supabase
        .from("invoices")
        .select("id, tenant_id")
        .eq("id", invoiceId)
        .single();

      if (!invoice) {
        throw new Error("Invoice not found");
      }

      const { data: payment, error: paymentError } = await supabase
        .from("payments")
        .insert({
          invoice_id: invoiceId,
          tenant_id: invoice.tenant_id,
          amount: amount,
          method: "stripe",
          provider: "stripe",
          status: "pending",
          payment_reference: data?.payment_intent_id || `STRIPE-${Date.now()}`,
          metadata: {
            payment_intent_id: data?.payment_intent_id,
            client_secret: data?.client_secret,
          },
        })
        .select()
        .single();

      if (paymentError) throw paymentError;

      return {
        success: true,
        paymentId: payment.id,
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

      const { data, error } = await supabase
        .from("payments")
        .select(`
          id,
          invoice_id,
          amount,
          status,
          method,
          payment_reference,
          transaction_ref,
          metadata,
          provider,
          created_at,
          updated_at,
          paid_at,
          processed_at
        `)
        .eq("id", paymentId)
        .maybeSingle();

      if (error) throw error;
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

