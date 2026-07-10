import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import * as communicationApi from "@/lib/api/communication";
import { useToast } from "@/hooks/useToast";
import { useAuth } from "@/contexts/AuthContext";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";

export type { DeliveryStatus } from "@/lib/api/communication";

export function useDeliveryTracking(messageId?: string) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  const { data: deliveryStatus, isLoading, error } = useQuery({
    queryKey: ["delivery-status", messageId],
    queryFn: async () => { if (!messageId) throw new Error("Message ID is required"); return communicationApi.getDeliveryStatus(messageId); },
    enabled: !!messageId,
  });

  const trackDelivery = useMutation({
    mutationFn: async (data: Partial<communicationApi.DeliveryStatus>) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "delivery_tracking");
      const result = await communicationApi.updateDeliveryTracking(data);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "delivery.tracked", entityType: "delivery_status", entityId: data.message_id, details: { status: data.status } });
      return result;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["delivery-status"] }); },
    onError: (error: Error) => { toast({ title: "Tracking Failed", description: error.message, variant: "destructive" }); },
  });

  return { deliveryStatus, isLoading, error, trackDelivery: trackDelivery.mutate };
}
