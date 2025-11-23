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
      const { error } = await supabase.functions.invoke('send-whatsapp', {
        body: params,
      });

      if (error) throw error;

      // Usage tracking is handled by the edge function
      // No need to track here as it's already done server-side

      return { success: true };
    },
    onSuccess: () => {
      toast.success('WhatsApp message sent successfully');
    },
    onError: (error: Error) => {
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
