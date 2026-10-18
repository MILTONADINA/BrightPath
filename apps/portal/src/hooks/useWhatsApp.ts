import { useMutation } from "@tanstack/react-query";
import * as communicationApi from "@/lib/api/communication";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";
import { WHATSAPP_CAPABILITY } from "@/lib/communication-channel-capabilities";

// Re-export types from API
export type { SendWhatsAppParams } from "@/lib/api/communication";

export function useWhatsApp() {
  const { profile } = useAuth();

  const sendWhatsApp = useMutation({
    mutationFn: async (params: communicationApi.SendWhatsAppParams) => {
      if (!WHATSAPP_CAPABILITY.available) {
        throw new Error(WHATSAPP_CAPABILITY.reason);
      }
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      // Authorization check
      await requirePermission(profile.id, "create", "notifications");

      const result = await communicationApi.sendWhatsAppMessage(params);

      // Audit log
      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "whatsapp.message_sent",
        entityType: "whatsapp_message",
        details: { to: params.to.slice(-4), templateName: params.templateName }, // Last 4 digits for privacy
      });

      return result;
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
    capability: WHATSAPP_CAPABILITY,
  };
}
