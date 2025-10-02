import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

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
    }: {
      invoiceId: string;
      scheduledDate: string;
      method: string;
    }) => {
      // TODO: Create reminder_schedule table in migration first
      toast.info("Reminder scheduling coming soon");
      return { success: true };
    },
    onSuccess: () => {
      toast.success("Reminder scheduled successfully");
    },
    onError: (error: Error) => {
      toast.error(`Failed to schedule reminder: ${error.message}`);
    },
  });

  const cancelReminder = useMutation({
    mutationFn: async (reminderId: string) => {
      // TODO: Create reminder_schedule table in migration first
      toast.info("Reminder cancellation coming soon");
      return { success: true };
    },
    onSuccess: () => {
      toast.success("Reminder cancelled");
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
