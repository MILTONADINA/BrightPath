import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { getConfig } from "@/lib/config";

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
    onError: (error: any) => {
      const message = error?.message || "Payment failed. Please try again.";
      toast.error(message);
    },
  });
}

export function usePaymentStatus(paymentId: string | null) {
  const config = getConfig();

  return useQuery({
    queryKey: ["payment-status", paymentId],
    queryFn: async () => {
      if (!paymentId) return null;
      
      const { data, error } = await supabase
        .from("payments")
        .select("*")
        .eq("id", paymentId)
        .single();

      if (error) throw error;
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
        .select("*")
        .eq("invoice_id", invoiceId)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data;
    },
    enabled: !!invoiceId,
  });
}
