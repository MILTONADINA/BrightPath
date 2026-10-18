/**
 * Enhanced Messaging Hook
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import * as messagesApi from "@/lib/api/messages";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/useToast";
import { logAuditEvent } from "@/lib/audit/auditLogger";
import { requirePermission } from "@/lib/authorization/checkPermissions";

// Re-export types from API
export type { MessageChannel, MessageOptIn, MessageDelivery } from "@/lib/api/messages";

export function useMessaging() {
  const { profile } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const channelsRead = useQuery({
    queryKey: ["message-channels", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];
      return messagesApi.fetchMessageChannels(profile.tenant_id);
    },
    enabled: !!profile?.tenant_id,
  });

  const optInsRead = useQuery({
    queryKey: ["message-opt-ins", profile?.id],
    queryFn: async () => {
      if (!profile?.id) return [];
      return messagesApi.fetchMessageOptIns(profile.id);
    },
    enabled: !!profile?.id,
  });

  const updateOptInMutation = useMutation({
    mutationFn: async ({ channelType, optedIn }: { channelType: 'sms' | 'whatsapp' | 'push'; optedIn: boolean }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "update", "message_opt_ins");

      const result = await messagesApi.updateMessageOptIn(profile.id, profile.tenant_id, channelType, optedIn);

      await logAuditEvent({
        userId: profile.id, tenantId: profile.tenant_id,
        action: optedIn ? "messaging.opted_in" : "messaging.opted_out",
        entityType: "message_opt_in",
        details: { channelType, optedIn },
      });

      return result;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["message-opt-ins"] });
      toast({ title: "Preferences updated", description: "Your messaging preferences have been saved." });
    },
    onError: (error: unknown) => {
      toast({ title: "Failed to update preferences", description: (error instanceof Error ? error.message : String(error)), variant: "destructive" });
    },
  });

  const getDeliveryStatus = async (messageId: string) => messagesApi.fetchMessageDeliveryStatus(messageId);

  return {
    channels: channelsRead.data || [], optIns: optInsRead.data || [],
    channelsError: channelsRead.error, optInsError: optInsRead.error,
    refetchChannels: channelsRead.refetch, refetchOptIns: optInsRead.refetch,
    updateOptIn: updateOptInMutation.mutate, getDeliveryStatus,
    isUpdating: updateOptInMutation.isPending,
  };
}
