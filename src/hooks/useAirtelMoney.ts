import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client.ts";
import { toast } from "sonner";
import { getConfig } from "@/lib/config";
import { getErrorMessage } from "@/lib/error-utils";

export function useInitiateAirtelPayment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      invoiceId,
      phoneNumber,
      currency = "UGX"
    }: {
      invoiceId: string;
      phoneNumber: string;
      currency?: string;
    }) => {
      // Generate idempotency key
      const idempotencyKey = `airtel-${Date.now()}-${Math.random().toString(36).substring(7)}`;

      const { data, error } = await supabase.functions.invoke('initiate-airtel-payment', {
        body: {
          invoiceId,
          phoneNumber,
          currency,
        },
        headers: {
          'idempotency-key': idempotencyKey,
        },
      });

      if (error) throw error;
      if (data?.error) {
        throw new Error(data.error);
      }
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["payments"] });
      queryClient.invalidateQueries({ queryKey: ["invoices"] });

      if (data?.success) {
        toast.success("Airtel Money payment request sent! Please check your phone.");
      } else if (data?.error) {
        toast.error(data.error);
      }
    },
    onError: (error: unknown) => {
      const errorMessage = getErrorMessage(error);

      // Handle specific error scenarios
      if (errorMessage.includes("not configured") || errorMessage.includes("AIRTEL_NOT_CONFIGURED")) {
        toast.error("Airtel Money is not configured. Please contact your school administrator.");
      } else if (errorMessage.includes("timeout") || errorMessage.includes("TIMEOUT")) {
        toast.error("Payment request timed out. Please try again.");
      } else if (errorMessage.includes("network") || errorMessage.includes("NETWORK")) {
        toast.error("Network error. Please check your connection and try again.");
      } else {
        toast.error(errorMessage);
      }
    },
  });
}

export function useAirtelPaymentStatus(paymentId: string | null) {
  const config = getConfig();

  return useQuery({
    queryKey: ["airtel-payment-status", paymentId],
    queryFn: async () => {
      if (!paymentId) return null;

      const { data, error} = await supabase
        .from("payments")
        .select(`
          id,
          invoice_id,
          amount,
          status,
          method,
          payment_reference,
          transaction_ref,
          phone_number,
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
      // Stop polling once payment is complete or failed
      const status = query.state.data?.status;
      return status === "pending" ? (config.payment.mpesa.pollInterval || 3000) : false;
    },
  });
}

