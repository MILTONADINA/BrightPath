import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import * as notificationsApi from "@/lib/api/notifications";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { getConfig } from "@/lib/config";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";
import { prodConsole } from "@/lib/production-logger";

// Re-export types from API
export type { Notification } from "@/lib/api/notifications";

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
      return notificationsApi.fetchNotifications(profile.id, limit);
    },
    enabled: !!profile?.id,
  });
}

/** Explicit newest-only collection for compact badges/dropdowns. */
export function useNotificationPreview(limit = 20) {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ['notifications-preview', profile?.id, limit],
    queryFn: () => notificationsApi.fetchNotificationPreview(limit),
    enabled: !!profile?.id,
  });
}

export function useUnreadNotificationsCount() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["notifications_unread_count", profile?.id],
    queryFn: async () => {
      if (!profile?.id) return 0;
      return notificationsApi.fetchUnreadCount(profile.id);
    },
    enabled: !!profile?.id,
    refetchInterval: getConfig().polling.notificationsRefetchMs,
  });
}

export function useMarkNotificationAsRead() {
  const queryClient = useQueryClient();
  useAuth();

  return useMutation({
    mutationFn: async (notificationId: string) => {
      return notificationsApi.markAsRead(notificationId);
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["notifications"] }),
        queryClient.invalidateQueries({
        queryKey: ["notifications_unread_count"],
      }),
      ]);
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
      if (!profile?.id) throw new Error("Not authenticated");
      return notificationsApi.markAllAsRead(profile.id);
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["notifications"] }),
        queryClient.invalidateQueries({
        queryKey: ["notifications_unread_count"],
      }),
      ]);
      toast.success("All notifications marked as read");
    },
    onError: (error: Error) => {
      toast.error(`Failed to mark all as read: ${error.message}`);
    },
  });
}

export function useDeleteNotification() {
  const queryClient = useQueryClient();
  useAuth();

  return useMutation({
    mutationFn: async (notificationId: string) => {
      return notificationsApi.deleteNotification(notificationId);
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["notifications"] }),
        queryClient.invalidateQueries({
        queryKey: ["notifications_unread_count"],
      }),
      ]);
      toast.success("Notification deleted");
    },
    onError: (error: Error) => {
      toast.error(`Failed to delete notification: ${error.message}`);
    },
  });
}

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
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      // Authorization check
      await requirePermission(profile.id, "create", "notifications");

      // tenant_id is derived server-side from the JWT — never sent from the
      // client. Including it would trip the global ValidationPipe
      // (forbidNonWhitelisted) and 400 the request, since CreateNotificationDto
      // does not whitelist a tenant_id property.
      const result = await notificationsApi.createNotification({
        user_id: data.recipientId,
        title: data.subject,
        message: data.body,
        type: 'info',
        metadata: data.metadata,
      });

      // Audit log
      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "notification.sent",
        entityType: "notification",
        entityId: result?.id,
        details: { recipientId: data.recipientId, subject: data.subject },
      });

      return result;
    },
    onError: (error: Error) => {
      toast.error(`Failed to send notification: ${error.message}`);
    },
  });
}

export function useSendGradeReleaseNotification() {
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (data: {
      assessmentId: string;
      assessmentName: string;
      courseName: string;
      className: string;
    }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      // Authorization check
      await requirePermission(profile.id, "create", "notifications");

      // Rely on the robust backend endpoint to fetch student IDs and fan out
      const { backendApi } = await import("@/lib/api/backend-api-client");
      const response = await backendApi.post('/notifications/grade-release', {
        assessmentId: data.assessmentId,
        assessmentName: data.assessmentName,
        courseName: data.courseName,
        className: data.className,
      });

      const notifiedCount = response.data?.notifiedCount || 0;

      // Audit log
      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "grades.release_notified",
        entityType: "assessment",
        entityId: data.assessmentId,
        details: { notifiedCount },
      });

      return { notifiedCount };
    },
    onSuccess: (result) => {
      if (result?.notifiedCount && result.notifiedCount > 0) {
        toast.success(`Notified ${result.notifiedCount} students and parents`);
      }
    },
    onError: (error: Error) => {
      prodConsole.error("Failed to send grade notifications:", error);
      toast.error("Failed to send notifications");
    },
  });
}

export function useSendReportCardEmail() {
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (data: {
      studentId: string;
      termId: string;
      recipientEmail: string;
      recipientName?: string;
    }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      // Authorization check
      await requirePermission(profile.id, "create", "notifications");

      // Call backend API for email sending
      const { backendApi } = await import("@/lib/api/backend-api-client");
      const response = await backendApi.post("/notifications/send-report-card", data);

      // Audit log
      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "report_card.emailed",
        entityType: "student",
        entityId: data.studentId,
        details: { termId: data.termId, recipientEmail: data.recipientEmail },
      });

      return response.data;
    },
    onSuccess: () => {
      toast.success("Report card sent via email");
    },
    onError: (error: Error) => {
      toast.error(error.message);
    },
  });
}
