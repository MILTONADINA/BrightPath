import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import * as notificationsApi from "@/lib/api/notifications";
import { useToast } from "@/hooks/useToast";
import { useAuth } from "@/contexts/AuthContext";
import { requirePermission } from "@/lib/authorization/checkPermissions";

// Re-export types from API
export type { SystemNotification } from "@/lib/api/notifications";

export const useSystemNotifications = (tenantId?: string) => {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  const { data: notifications, isLoading, error, refetch } = useQuery({
    queryKey: ["system-notifications", tenantId],
    queryFn: () => notificationsApi.fetchSystemNotifications(),
  });

  const markAsRead = useMutation({
    mutationFn: async (notificationId: string) => {
      if (!profile?.id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "update", "system_notifications", notificationId);

      return notificationsApi.markSystemNotificationAsRead(notificationId);
    },
    onSuccess: () => {
      return queryClient.invalidateQueries({ queryKey: ["system-notifications"] });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: `Failed to mark notification as read: ${error.message}`, variant: "destructive" });
    },
  });

  const unreadCount = notifications?.filter((n) => !n.is_read).length || 0;

  return {
    notifications,
    isLoading,
    error,
    refetch,
    markAsRead: markAsRead.mutate,
    unreadCount,
  };
};
