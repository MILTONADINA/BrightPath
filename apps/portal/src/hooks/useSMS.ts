import { useMutation } from "@tanstack/react-query";
import * as smsApi from "@/lib/api/sms";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { incrementUsage } from "@/lib/entitlements/quotaService";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";

// Re-export types from API
export type { SendEdgeSMSParams } from "@/lib/api/sms";

export function useSMS() {
  const { profile } = useAuth();

  const sendSMS = useMutation({
    mutationFn: async (params: smsApi.SendEdgeSMSParams) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      // Authorization check
      await requirePermission(profile.id, "create", "notifications");

      const data = await smsApi.sendEdgeFunctionSMS(params);

      // Audit log
      const recipients = Array.isArray(params.to) ? params.to.length : 1;
      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "sms.sent",
        entityType: "sms_message",
        details: { recipients },
      });

      // Track usage after successful send
      if (data.success) {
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
      toast.success('SMS sent successfully');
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

// Alias for bulk SMS functionality (uses same underlying SMS hook)
export const useSendBulkSms = useSMS;

// Alias for single SMS functionality (uses same underlying SMS hook)
export const useSendSms = useSMS;


