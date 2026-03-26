import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { subscribeToNotifications, unsubscribe } from "@/lib/api/realtime";
import { toast } from "sonner";

export function useRealtimeNotifications(userId: string | undefined) {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!userId) return;

    const channel = subscribeToNotifications(userId, (payload) => {
      const notification = payload.new as { subject?: string; body?: string };

      // Show toast for new notification
      toast.info(notification.subject || "New notification", {
        description: notification.body?.substring(0, 100),
      });

      // Invalidate notifications query
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
    });

    return () => {
      unsubscribe(channel);
    };
  }, [userId, queryClient]);
}
