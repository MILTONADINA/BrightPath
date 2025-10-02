import { useMutation } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface SendSMSParams {
  tenant_id: string;
  to: string | string[];
  message: string;
  notification_id?: string;
}

export function useSMS() {
  const sendSMS = useMutation({
    mutationFn: async (params: SendSMSParams) => {
      const { data, error } = await supabase.functions.invoke('send-sms', {
        body: params,
      });

      if (error) throw error;
      if (!data?.success) throw new Error(data?.error || 'Failed to send SMS');

      return data;
    },
    onSuccess: (data) => {
      console.log('SMS sent successfully:', data);
      toast.success('SMS sent successfully');
    },
    onError: (error: Error) => {
      console.error('SMS sending failed:', error);
      toast.error(`Failed to send SMS: ${error.message}`);
    },
  });

  return {
    sendSMS: sendSMS.mutate,
    sendSMSAsync: sendSMS.mutateAsync,
    isLoading: sendSMS.isPending,
    isError: sendSMS.isError,
    error: sendSMS.error,
  };
}
