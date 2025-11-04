import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client.ts";
import { toast } from "sonner";

interface InvoiceWithTerms {
  term_id: string;
  terms: {
    tenant_id: string;
  } | null;
}

export function usePaymentReminders() {
  const queryClient = useQueryClient();

  const sendReminder = useMutation({
    mutationFn: async ({ invoiceId, method }: { invoiceId: string; method: string }) => {
      const { data, error } = await supabase.functions.invoke("send-payment-reminder", {
        body: {
          invoiceId,
          method, // email, sms, or both
        },
      });

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      toast.success("Payment reminder sent successfully");
      queryClient.invalidateQueries({ queryKey: ["subscription-invoices"] });
    },
    onError: (error: Error) => {
      toast.error(`Failed to send reminder: ${error.message}`);
    },
  });

  const scheduleReminder = useMutation({
    mutationFn: async ({
      invoiceId,
      scheduledDate,
      method,
      reminderType = "before_due",
      daysOffset = 3,
    }: {
      invoiceId: string;
      scheduledDate: string;
      method: string;
      reminderType?: string;
      daysOffset?: number;
    }) => {
      // Get tenant_id from the invoice
      const { data: invoice } = await supabase
        .from("invoices")
        .select("term_id, terms(tenant_id)")
        .eq("id", invoiceId)
        .maybeSingle();

      if (!invoice) throw new Error("Invoice not found");
      
      const typedInvoice = invoice as unknown as InvoiceWithTerms;
      const tenantId = typedInvoice.terms?.tenant_id;
      if (!tenantId) throw new Error("Tenant ID not found");

      const { data, error } = await supabase
        .from("reminder_schedule")
        .insert({
          tenant_id: tenantId,
          invoice_id: invoiceId,
          scheduled_date: scheduledDate,
          reminder_type: reminderType,
          days_offset: daysOffset,
          method: method,
          status: "pending",
        })
        .select()
        .maybeSingle();

      if (error) throw error;
      if (!data) throw new Error("Failed to schedule reminder");
      return data;
    },
    onSuccess: () => {
      toast.success("Reminder scheduled successfully");
      queryClient.invalidateQueries({ queryKey: ["reminder-schedule"] });
    },
    onError: (error: Error) => {
      toast.error(`Failed to schedule reminder: ${error.message}`);
    },
  });

  const cancelReminder = useMutation({
    mutationFn: async (reminderId: string) => {
      const { error } = await supabase
        .from("reminder_schedule")
        .update({ status: "cancelled" })
        .eq("id", reminderId);

      if (error) throw error;
      return { success: true };
    },
    onSuccess: () => {
      toast.success("Reminder cancelled");
      queryClient.invalidateQueries({ queryKey: ["reminder-schedule"] });
    },
    onError: (error: Error) => {
      toast.error(`Failed to cancel reminder: ${error.message}`);
    },
  });

  return {
    sendReminder,
    scheduleReminder,
    cancelReminder,
  };
}
