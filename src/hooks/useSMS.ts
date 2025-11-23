import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { incrementUsage } from "@/lib/entitlements/quotaService";

interface SendSMSParams {
  tenant_id: string;
  to: string | string[];
  message: string;
  notification_id?: string;
}

export function useSMS() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  const sendSMS = useMutation({
    mutationFn: async (params: SendSMSParams) => {
      const { data, error } = await supabase.functions.invoke('send-sms', {
        body: params,
      });

      if (error) throw error;
      if (!data?.success) throw new Error(data?.error || 'Failed to send SMS');

      // Track usage after successful send
      if (profile?.tenant_id && data.success) {
        const recipients = Array.isArray(params.to) ? params.to.length : 1;
        try {
          await incrementUsage(profile.tenant_id, 'sms_sent', recipients);
        } catch (usageError) {
          // Log but don't fail the send operation if usage tracking fails
          const { prodConsole } = await import("@/lib/production-logger");
          prodConsole.error("Failed to track SMS usage:", usageError);
        }
      }

      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["security-events"] });
    },
    onError: (error: Error) => {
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
