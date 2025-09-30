import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Database } from "@/integrations/supabase/types";
import { toast } from "sonner";

type Notification = Database["public"]["Tables"]["notifications"]["Row"];
type NotificationInsert = Database["public"]["Tables"]["notifications"]["Insert"];

export interface NotificationWithDetails {
  id: string;
  type: string;
  title: string;
  message: string;
  read: boolean;
  created_at: string;
  tenant_id: string;
  recipient_id: string;
  metadata?: any;
  profiles: {
    full_name: string;
    avatar_url: string | null;
  } | null;
}

// ============================================================================
// NOTIFICATION QUERIES
// ============================================================================

/**
 * Get notifications for current user
 */
export function useNotifications(limit: number = 50) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["notifications", profile?.id, limit],
    queryFn: async () => {
      if (!profile?.id) return [];

      const { data, error } = await supabase
        .from("notifications")
        .select("*")
        .eq("recipient_id", profile.id)
        .order("created_at", { ascending: false })
        .limit(limit);

      if (error) throw error;
      
      return (data || []).map(n => ({
        id: n.id,
        type: n.channel,
        title: n.subject || 'Notification',
        message: n.body,
        read: n.status === 'sent',
        created_at: n.created_at,
        tenant_id: n.tenant_id,
        recipient_id: n.recipient_id,
        metadata: n.metadata,
        profiles: null
      }));
    },
    enabled: !!profile?.id,
  });
}

/**
 * Get unread notifications count
 */
export function useUnreadNotificationsCount() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["unread_notifications_count", profile?.id],
    queryFn: async () => {
      if (!profile?.id) return 0;

      const { count, error } = await supabase
        .from("notifications")
        .select("*", { count: "exact", head: true })
        .eq("user_id", profile.id)
        .eq("read", false);

      if (error) throw error;
      return count || 0;
    },
    enabled: !!profile?.id,
  });
}

/**
 * Get notifications by type
 */
export function useNotificationsByType(type: string, limit: number = 20) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["notifications_by_type", profile?.id, type, limit],
    queryFn: async () => {
      if (!profile?.id) return [];

      const { data, error } = await supabase
        .from("notifications")
        .select(`
          *,
          profiles!notifications_created_by_fkey(
            full_name,
            avatar_url
          )
        `)
        .eq("user_id", profile.id)
        .eq("type", type)
        .order("created_at", { ascending: false })
        .limit(limit);

      if (error) throw error;
      return data as unknown as NotificationWithDetails[];
    },
    enabled: !!profile?.id && !!type,
  });
}

// ============================================================================
// NOTIFICATION MUTATIONS
// ============================================================================

/**
 * Create notification
 */
export function useCreateNotification() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (data: Omit<NotificationInsert, "created_by">) => {
      const { data: result, error } = await supabase
        .from("notifications")
        .insert({
          ...data,
          created_by: profile?.id!,
        })
        .select()
        .single();

      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
      queryClient.invalidateQueries({ queryKey: ["unread_notifications_count"] });
    },
  });
}

/**
 * Mark notification as read
 */
export function useMarkNotificationRead() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("notifications")
        .update({ read: true, read_at: new Date().toISOString() })
        .eq("id", id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
      queryClient.invalidateQueries({ queryKey: ["unread_notifications_count"] });
    },
  });
}

/**
 * Mark all notifications as read
 */
export function useMarkAllNotificationsRead() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async () => {
      const { error } = await supabase
        .from("notifications")
        .update({ read: true, read_at: new Date().toISOString() })
        .eq("user_id", profile?.id!)
        .eq("read", false);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
      queryClient.invalidateQueries({ queryKey: ["unread_notifications_count"] });
      toast.success("All notifications marked as read");
    },
    onError: (error: Error) => {
      toast.error(`Failed to mark notifications as read: ${error.message}`);
    },
  });
}

/**
 * Delete notification
 */
export function useDeleteNotification() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("notifications")
        .delete()
        .eq("id", id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
      queryClient.invalidateQueries({ queryKey: ["unread_notifications_count"] });
      toast.success("Notification deleted");
    },
    onError: (error: Error) => {
      toast.error(`Failed to delete notification: ${error.message}`);
    },
  });
}

// ============================================================================
// NOTIFICATION HELPERS
// ============================================================================

/**
 * Notification type definitions
 */
export const NOTIFICATION_TYPES = {
  // System notifications
  SYSTEM_UPDATE: "system_update",
  MAINTENANCE: "maintenance",
  
  // Academic notifications
  ASSESSMENT_DUE: "assessment_due",
  GRADES_PUBLISHED: "grades_published",
  ATTENDANCE_REQUIRED: "attendance_required",
  
  // Financial notifications
  PAYMENT_DUE: "payment_due",
  PAYMENT_RECEIVED: "payment_received",
  PAYMENT_OVERDUE: "payment_overdue",
  
  // Student notifications
  ENROLLMENT_APPROVED: "enrollment_approved",
  ENROLLMENT_REJECTED: "enrollment_rejected",
  SUSPENSION_NOTICE: "suspension_notice",
  
  // Staff notifications
  TIMETABLE_UPDATED: "timetable_updated",
  ASSIGNMENT_CREATED: "assignment_created",
  MEETING_SCHEDULED: "meeting_scheduled",
  
  // General notifications
  ANNOUNCEMENT: "announcement",
  REMINDER: "reminder",
  WARNING: "warning",
  SUCCESS: "success",
  ERROR: "error",
} as const;

/**
 * Get notification icon
 */
export function getNotificationIcon(type: string): string {
  const iconMap: Record<string, string> = {
    [NOTIFICATION_TYPES.SYSTEM_UPDATE]: "🔧",
    [NOTIFICATION_TYPES.MAINTENANCE]: "🛠️",
    [NOTIFICATION_TYPES.ASSESSMENT_DUE]: "📝",
    [NOTIFICATION_TYPES.GRADES_PUBLISHED]: "📊",
    [NOTIFICATION_TYPES.ATTENDANCE_REQUIRED]: "📅",
    [NOTIFICATION_TYPES.PAYMENT_DUE]: "💰",
    [NOTIFICATION_TYPES.PAYMENT_RECEIVED]: "✅",
    [NOTIFICATION_TYPES.PAYMENT_OVERDUE]: "⚠️",
    [NOTIFICATION_TYPES.ENROLLMENT_APPROVED]: "🎉",
    [NOTIFICATION_TYPES.ENROLLMENT_REJECTED]: "❌",
    [NOTIFICATION_TYPES.SUSPENSION_NOTICE]: "⏸️",
    [NOTIFICATION_TYPES.TIMETABLE_UPDATED]: "⏰",
    [NOTIFICATION_TYPES.ASSIGNMENT_CREATED]: "📚",
    [NOTIFICATION_TYPES.MEETING_SCHEDULED]: "🤝",
    [NOTIFICATION_TYPES.ANNOUNCEMENT]: "📢",
    [NOTIFICATION_TYPES.REMINDER]: "🔔",
    [NOTIFICATION_TYPES.WARNING]: "⚠️",
    [NOTIFICATION_TYPES.SUCCESS]: "✅",
    [NOTIFICATION_TYPES.ERROR]: "❌",
  };
  
  return iconMap[type] || "📢";
}

/**
 * Get notification color
 */
export function getNotificationColor(type: string): string {
  const colorMap: Record<string, string> = {
    [NOTIFICATION_TYPES.SYSTEM_UPDATE]: "text-blue-600",
    [NOTIFICATION_TYPES.MAINTENANCE]: "text-orange-600",
    [NOTIFICATION_TYPES.ASSESSMENT_DUE]: "text-purple-600",
    [NOTIFICATION_TYPES.GRADES_PUBLISHED]: "text-green-600",
    [NOTIFICATION_TYPES.ATTENDANCE_REQUIRED]: "text-indigo-600",
    [NOTIFICATION_TYPES.PAYMENT_DUE]: "text-yellow-600",
    [NOTIFICATION_TYPES.PAYMENT_RECEIVED]: "text-green-600",
    [NOTIFICATION_TYPES.PAYMENT_OVERDUE]: "text-red-600",
    [NOTIFICATION_TYPES.ENROLLMENT_APPROVED]: "text-green-600",
    [NOTIFICATION_TYPES.ENROLLMENT_REJECTED]: "text-red-600",
    [NOTIFICATION_TYPES.SUSPENSION_NOTICE]: "text-red-600",
    [NOTIFICATION_TYPES.TIMETABLE_UPDATED]: "text-cyan-600",
    [NOTIFICATION_TYPES.ASSIGNMENT_CREATED]: "text-pink-600",
    [NOTIFICATION_TYPES.MEETING_SCHEDULED]: "text-blue-600",
    [NOTIFICATION_TYPES.ANNOUNCEMENT]: "text-gray-600",
    [NOTIFICATION_TYPES.REMINDER]: "text-yellow-600",
    [NOTIFICATION_TYPES.WARNING]: "text-orange-600",
    [NOTIFICATION_TYPES.SUCCESS]: "text-green-600",
    [NOTIFICATION_TYPES.ERROR]: "text-red-600",
  };
  
  return colorMap[type] || "text-gray-600";
}

/**
 * Get notification priority
 */
export function getNotificationPriority(type: string): "low" | "medium" | "high" | "urgent" {
  const priorityMap: Record<string, "low" | "medium" | "high" | "urgent"> = {
    [NOTIFICATION_TYPES.PAYMENT_OVERDUE]: "urgent",
    [NOTIFICATION_TYPES.SUSPENSION_NOTICE]: "urgent",
    [NOTIFICATION_TYPES.ERROR]: "high",
    [NOTIFICATION_TYPES.WARNING]: "high",
    [NOTIFICATION_TYPES.ASSESSMENT_DUE]: "medium",
    [NOTIFICATION_TYPES.PAYMENT_DUE]: "medium",
    [NOTIFICATION_TYPES.ATTENDANCE_REQUIRED]: "medium",
    [NOTIFICATION_TYPES.ANNOUNCEMENT]: "low",
    [NOTIFICATION_TYPES.REMINDER]: "low",
    [NOTIFICATION_TYPES.SUCCESS]: "low",
  };
  
  return priorityMap[type] || "medium";
}
