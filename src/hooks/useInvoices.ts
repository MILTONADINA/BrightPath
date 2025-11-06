import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client.ts";
import { toast } from "sonner";

interface CreateInvoiceParams {
  student_id: string;
  term_id: string;
  due_date: string;
  notes?: string;
  items: Array<{
    description: string;
    amount: number;
    fee_profile_id?: string;
  }>;
}

export function useCreateInvoice() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (params: CreateInvoiceParams) => {
      const { data, error } = await supabase.rpc("create_invoice_with_items", {
        p_student_id: params.student_id,
        p_term_id: params.term_id,
        p_due_date: params.due_date,
        p_notes: params.notes || "",
        p_items: params.items as Array<{ description: string; amount: number; fee_profile_id?: string }>,
      });

      if (error) throw error;

      const result = data as { success?: boolean; error?: string; invoice_number?: string };
      if (!result?.success) {
        throw new Error(result?.error || "Failed to create invoice");
      }

      return result;
    },
    onSuccess: (data: { invoice_number?: string }) => {
      queryClient.invalidateQueries({ queryKey: ["invoices"] });
      toast.success(`Invoice ${data.invoice_number} created successfully`);
    },
    onError: (error: Error) => {
      toast.error(`Failed to create invoice: ${error.message}`);
    },
  });
}

export function useVerifyReceiptUniqueness() {
  return useMutation({
    mutationFn: async (receiptNumber: string) => {
      const { data, error } = await supabase.rpc("verify_receipt_uniqueness", {
        p_receipt_number: receiptNumber,
      });

      if (error) throw error;
      return data as boolean;
    },
  });
}
