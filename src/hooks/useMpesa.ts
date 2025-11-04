import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client.ts";
import { toast } from "sonner";
import { getConfig } from "@/lib/config";
import { getErrorMessage } from "@/lib/error-utils";

export function useInitiateMpesaPayment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ 
      invoiceId, 
      phoneNumber, 
      amount 
    }: { 
      invoiceId: string; 
      phoneNumber: string; 
      amount: number;
    }) => {
      const { data, error } = await supabase.functions.invoke('initiate-mpesa-payment', {
        body: {
          invoice_id: invoiceId,
          phone_number: phoneNumber,
          amount
        }
      });

      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["payments"] });
      queryClient.invalidateQueries({ queryKey: ["invoices"] });
      
      if (data?.success) {
        toast.success(data.message || "M-Pesa prompt sent! Please check your phone.");
      } else if (data?.error) {
        toast.error(data.error);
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
      return query.state.data?.status === "pending" ? config.payment.mpesa.pollInterval : false;
    },
  });
}

export function useInvoicePayments(invoiceId: string | undefined) {
  return useQuery({
    queryKey: ["invoice-payments", invoiceId],
    queryFn: async () => {
      if (!invoiceId) return [];
      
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
          phone_number,
          metadata,
          provider,
          created_at,
          updated_at,
          paid_at,
          processed_at
        `)
        .eq("invoice_id", invoiceId)
        .order("created_at", { ascending: false })
        .limit(100);

      if (error) throw error;
      return data;
    },
    enabled: !!invoiceId,
  });
}
