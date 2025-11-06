import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client.ts";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { getConfig } from "@/lib/config";

export interface NotificationWithDetails {
  id: string;
  recipient_id: string;
  tenant_id: string;
  subject: string | null;
  body: string;
  channel: string;
  status: string;
  sent_at: string | null;
  error: string | null;
  template_id: string | null;
  metadata?: Record<string, unknown>;
  created_at: string;
}

export function useNotifications(limit: number = 20) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["notifications", profile?.id, limit],
    queryFn: async () => {
      if (!profile?.id) return [];

      const { data, error } = await supabase
        .from("notifications")
        .select(`
          id,
          recipient_id,
          tenant_id,
          subject,
          body,
          channel,
          status,
          sent_at,
          error,
          template_id,
          metadata,
          created_at
        `)
        .eq("recipient_id", profile.id)
        .order("created_at", { ascending: false })
        .limit(limit);

      if (error) throw error;
      return data as NotificationWithDetails[];
    },
    enabled: !!profile?.id,
  });
}

export function useUnreadNotificationsCount() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["notifications_unread_count", profile?.id],
    queryFn: async () => {
      if (!profile?.id) return 0;

      const { count, error } = await supabase
        .from("notifications")
        .select("*", { count: "exact", head: true })
        .eq("recipient_id", profile.id)
        .eq("status", "pending");

      if (error) throw error;
      return count || 0;
    },
    enabled: !!profile?.id,
    refetchInterval: getConfig().polling.notificationsRefetchMs,
  });
}

export function useMarkNotificationAsRead() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (notificationId: string) => {
      const { error } = await supabase
        .from("notifications")
        .update({ status: "sent" })
        .eq("id", notificationId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
      queryClient.invalidateQueries({ queryKey: ["notifications_unread_count"] });
    },
    onError: (error: Error) => {
      toast.error(`Failed to mark notification as read: ${error.message}`);
    },
  });
}

export function useMarkAllNotificationsAsRead() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async () => {
      if (!profile?.id) throw new Error("No user profile");

      const { error } = await supabase
        .from("notifications")
        .update({ status: "sent" })
        .eq("recipient_id", profile.id)
        .eq("status", "pending");

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
      queryClient.invalidateQueries({ queryKey: ["notifications_unread_count"] });
      toast.success("All notifications marked as read");
    },
    onError: (error: Error) => {
      toast.error(`Failed to mark all as read: ${error.message}`);
    },
  });
}

export function useDeleteNotification() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (notificationId: string) => {
      const { error } = await supabase
        .from("notifications")
        .delete()
        .eq("id", notificationId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
      queryClient.invalidateQueries({ queryKey: ["notifications_unread_count"] });
      toast.success("Notification deleted");
    },
    onError: (error: Error) => {
      toast.error(`Failed to delete notification: ${error.message}`);
    },
  });
}
