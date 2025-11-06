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

      // Track usage after successful send
      if (profile?.tenant_id && data.success) {
        const recipients = Array.isArray(params.to) ? params.to.length : 1;
        try {
          await incrementUsage(profile.tenant_id, 'whatsapp_sent', recipients);
        } catch (usageError) {
          // Log but don't fail the send operation if usage tracking fails
          const { prodConsole } = await import("@/lib/production-logger");
          prodConsole.error("Failed to track WhatsApp usage:", usageError);
        }
      }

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
