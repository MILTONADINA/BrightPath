import { useMutation } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface SendWhatsAppParams {
  tenant_id: string;
  to: string | string[];
  message: string;
  notification_id?: string;
  media_url?: string;
}

export function useWhatsApp() {
  const sendWhatsApp = useMutation({
    mutationFn: async (params: SendWhatsAppParams) => {
      const { data, error } = await supabase.functions.invoke('send-whatsapp', {
        body: params,
      });

      if (error) throw error;
      if (!data?.success) throw new Error(data?.error || 'Failed to send WhatsApp message');

      return data;
    },
    onSuccess: (data) => {
      console.log('WhatsApp message sent successfully:', data);
      toast.success('WhatsApp message sent successfully');
    },
    onError: (error: Error) => {
      console.error('WhatsApp sending failed:', error);
      toast.error(`Failed to send WhatsApp message: ${error.message}`);
    },
  });

  return {
    sendWhatsApp: sendWhatsApp.mutate,
    sendWhatsAppAsync: sendWhatsApp.mutateAsync,
    isLoading: sendWhatsApp.isPending,
    isError: sendWhatsApp.isError,
    error: sendWhatsApp.error,
  };
}
