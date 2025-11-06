import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client.ts";
import { useToast } from "@/hooks/use-toast";

export interface SystemNotification {
  id: string;
  tenant_id?: string;
  title: string;
  message: string;
  notification_type: "info" | "warning" | "error" | "maintenance";
  priority: "low" | "medium" | "high" | "urgent";
  is_read: boolean;
  expires_at?: string;
  action_url?: string;
  metadata: Record<string, unknown>;
  created_at: string;
}

export const useSystemNotifications = (tenantId?: string) => {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: notifications, isLoading } = useQuery({
    queryKey: ["system-notifications", tenantId],
    queryFn: async () => {
      const query = supabase
        .from("system_notifications")
        .select("id, tenant_id, title, message, notification_type, priority, is_read, expires_at, action_url, metadata, created_at")
        .order("priority", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(50);

      if (tenantId) {
        query.eq("tenant_id", tenantId);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data as SystemNotification[];
    },
  });

  const markAsRead = useMutation({
    mutationFn: async (notificationId: string) => {
      const { data, error } = await supabase
        .from("system_notifications")
        .update({ is_read: true })
        .eq("id", notificationId)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["system-notifications"] });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: `Failed to mark notification as read: ${error.message}`,
        variant: "destructive",
      });
    },
  });

  const unreadCount = notifications?.filter((n) => !n.is_read).length || 0;

  return {
    notifications,
    isLoading,
    markAsRead: markAsRead.mutate,
    unreadCount,
  };
};
