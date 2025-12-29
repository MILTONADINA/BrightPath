import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { backendApi } from "@/lib/backend-api";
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
        .select(
          `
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
        `
        )
        .eq("recipient_id", profile.id)
        .order("created_at", { ascending: false })
        .limit(limit);

      // Use backend API for notifications
      try {
        const response = await backendApi.get(`/notifications?limit=${limit}`);
        return response.data || [];
      } catch (error) {
        console.error('Failed to fetch notifications:', error);
        throw error;
      }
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
      queryClient.invalidateQueries({
        queryKey: ["notifications_unread_count"],
      });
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
      queryClient.invalidateQueries({
        queryKey: ["notifications_unread_count"],
      });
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
      queryClient.invalidateQueries({
        queryKey: ["notifications_unread_count"],
      });
      toast.success("Notification deleted");
    },
    onError: (error: Error) => {
      toast.error(`Failed to delete notification: ${error.message}`);
    },
  });
}

// Send notification to a user
export function useSendNotification() {
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (data: {
      recipientId: string;
      subject: string;
      body: string;
      channel?: string;
      metadata?: Record<string, unknown>;
    }) => {
      if (!profile?.tenant_id) throw new Error("No tenant");

      // Use backend API for creating notifications
      try {
        await backendApi.post('/notifications', {
          recipientId: data.recipientId,
          subject: data.subject,
          body: data.body,
          channel: data.channel || "in_app",
          metadata: data.metadata,
        });
      } catch (error) {
        console.error('Failed to create notification:', error);
        throw error;
      }
    },
  });
}

// Send grade release notifications to students and parents
export function useSendGradeReleaseNotification() {
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (data: {
      assessmentId: string;
      assessmentName: string;
      courseName: string;
      className: string;
    }) => {
      if (!profile?.tenant_id) throw new Error("No tenant");

      // Fetch students who have grades for this assessment
      const { data: grades, error: gradesError } = await supabase
        .from("grades")
        .select(
          `
          student_id,
          students!inner(id, profile_id)
        `
        )
        .eq("assessment_id", data.assessmentId);

      if (gradesError) throw gradesError;

      // Get unique student profile IDs
      const studentProfileIds = new Set<string>();
      const studentIds: string[] = [];
      grades?.forEach((g) => {
        const student = g.students as { id: string; profile_id: string } | null;
        if (student?.profile_id) {
          studentProfileIds.add(student.profile_id);
          studentIds.push(student.id);
        }
      });

      // Fetch parent profile IDs for these students
      const { data: parentLinks } = await supabase
        .from("parent_student_relationships")
        .select("profiles!parent_student_relationships_parent_id_fkey(id)")
        .in("student_id", studentIds);

      const parentProfileIds = new Set<string>();
      parentLinks?.forEach((link) => {
        const parent = link.profiles as { id: string } | null;
        if (parent?.id) parentProfileIds.add(parent.id);
      });

      // Combine all recipients
      const allRecipientIds = [...studentProfileIds, ...parentProfileIds];

      if (allRecipientIds.length === 0) {
        return { notifiedCount: 0 };
      }

      // Create notifications for all recipients
      const notifications = allRecipientIds.map((recipientId) => ({
        tenant_id: profile.tenant_id,
        recipient_id: recipientId,
        subject: "Grades Released",
        body: `Grades for ${data.assessmentName} (${data.courseName} - ${data.className}) have been released. View your results now.`,
        channel: "in_app",
        status: "pending",
        metadata: {
          assessment_id: data.assessmentId,
          assessment_name: data.assessmentName,
          course_name: data.courseName,
          class_name: data.className,
          type: "grade_release",
        },
      }));

      const { error } = await supabase
        .from("notifications")
        .insert(notifications);

      if (error) throw error;

      return { notifiedCount: allRecipientIds.length };
    },
    onSuccess: (result) => {
      if (result?.notifiedCount && result.notifiedCount > 0) {
        toast.success(`Notified ${result.notifiedCount} students and parents`);
      }
    },
    onError: (error: Error) => {
      console.error("Failed to send grade notifications:", error);
      toast.error("Failed to send notifications");
    },
  });
}

// Send report card via email (placeholder for email service integration)
export function useSendReportCardEmail() {
  return useMutation({
    mutationFn: async (data: {
      studentId: string;
      termId: string;
      recipientEmail: string;
      recipientName?: string;
    }) => {
      // This would call an Edge Function that generates PDF and sends email
      const { data: response, error } = await supabase.functions.invoke(
        "send-report-card-email",
        {
          body: data,
        }
      );

      if (error) {
        // If function doesn't exist, throw helpful error
        throw new Error(
          "Email service not configured. Please contact administrator."
        );
      }

      return response;
    },
    onSuccess: () => {
      toast.success("Report card sent via email");
    },
    onError: (error: Error) => {
      toast.error(error.message);
    },
  });
}
