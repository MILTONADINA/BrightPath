import { useMutation } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client.ts";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { incrementUsage } from "@/lib/entitlements/quotaService";

interface SendWhatsAppParams {
  tenant_id: string;
  to: string | string[];
  message: string;
  notification_id?: string;
  media_url?: string;
}

export function useWhatsApp() {
  const { profile } = useAuth();

  const sendWhatsApp = useMutation({
    mutationFn: async (params: SendWhatsAppParams) => {
      const { data, error } = await supabase.functions.invoke('send-whatsapp', {
        body: params,
      });

      if (error) throw error;
      if (!data?.success) throw new Error(data?.error || 'Failed to send WhatsApp message');

      // Usage tracking is handled by the edge function
      // No need to track here as it's already done server-side

      return data;
    },
    onSuccess: (data) => {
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
