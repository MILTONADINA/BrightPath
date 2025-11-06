import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client.ts";
import { useToast } from "@/hooks/use-toast";

interface DeliveryStatus {
  id: string;
  messageId: string;
  channel: "email" | "sms" | "whatsapp";
  status: "sent" | "delivered" | "read" | "failed";
  deliveredAt?: string;
  readAt?: string;
  errorMessage?: string;
}

export function useDeliveryTracking(messageId?: string) {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: deliveryStatus, isLoading } = useQuery({
    queryKey: ["delivery-status", messageId],
    queryFn: async () => {
      if (!messageId) throw new Error("Message ID is required");

      // Fetch notification from database
      const { data: notification, error } = await supabase
        .from("notifications")
        .select(`
          id,
          channel,
          status,
          sent_at,
          metadata
        `)
        .eq("id", messageId)
        .maybeSingle();

      if (error) throw error;
      if (!notification) {
        throw new Error("Notification not found");
      }

      // Map database status to delivery status
      const statusMap: Record<string, "sent" | "delivered" | "read" | "failed"> = {
        pending: "sent",
        sent: "delivered",
        delivered: "delivered",
        read: "read",
        failed: "failed",
      };

      const metadata = notification.metadata as Record<string, unknown> | null;

      return {
        id: notification.id,
        messageId,
        channel: (notification.channel || "email") as "email" | "sms" | "whatsapp",
        status: statusMap[notification.status || "pending"] || "sent",
        deliveredAt: notification.sent_at || undefined,
        readAt: metadata?.read_at ? String(metadata.read_at) : undefined,
        errorMessage: notification.status === "failed" ? String(metadata?.error || "Delivery failed") : undefined,
      } as DeliveryStatus;
    },
    enabled: !!messageId,
  });

  const trackDelivery = useMutation({
    mutationFn: async (data: Partial<DeliveryStatus>) => {
      // Mock implementation - replace with actual API call
      // Delivery tracking - currently returns mock data; API integration pending
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["delivery-status"] });
    },
    onError: (error: Error) => {
      toast({
        title: "Tracking Failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  return {
    deliveryStatus,
    isLoading,
    trackDelivery: trackDelivery.mutate,
  };
}
