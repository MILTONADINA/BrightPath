import { useQuery } from "@tanstack/react-query";
import { subDays, format } from "date-fns";
import { backendApi } from "@/lib/api/backendApi";

export interface Notification {
  id: string;
  type: "email" | "sms" | "push" | "in-app";
  subject: string;
  recipient: string;
  tenant_name?: string;
  status: "sent" | "delivered" | "failed" | "opened";
  sent_at: string;
  opened_at?: string;
  error_message?: string;
}

export interface NotificationDailyStat {
  date: string;
  emails: number;
  sms: number;
  push: number;
}

export interface PlatformNotifications {
  notifications: Notification[];
  dailyStats: NotificationDailyStat[];
  totalSent: number;
  delivered: number;
  opened: number;
  failed: number;
}

// Shape returned by GET /notifications/sent (NestJS NotificationsSentService).
interface SentNotificationDto {
  id: string;
  title?: string;
  message?: string;
  type?: string;
  is_read?: boolean;
  action_url?: string;
  created_at: string;
}

function mapType(type?: string): Notification["type"] {
  if (type === "email" || type === "sms" || type === "push" || type === "in-app") {
    return type;
  }
  return "in-app";
}

/**
 * Real sent-notification history from the backend. The backend persists a
 * recipient-side notifications table but has no sender/delivery telemetry, so
 * GET /notifications/sent currently returns an empty list — we surface that as
 * an honest empty state (zeroed stats, flat 7-day series) instead of
 * fabricating records or random per-day volumes.
 */
export function usePlatformNotifications() {
  return useQuery<PlatformNotifications>({
    queryKey: ["platform-notifications"],
    queryFn: async () => {
      const { data } = await backendApi.get<SentNotificationDto[]>(
        "/notifications/sent"
      );
      const rows = Array.isArray(data) ? data : [];

      const notifications: Notification[] = rows.map((n) => ({
        id: n.id,
        type: mapType(n.type),
        subject: n.title ?? n.message ?? "Notification",
        recipient: "—",
        status: n.is_read ? "opened" : "delivered",
        sent_at: n.created_at,
      }));

      // 7-day series derived from real sent_at timestamps. No random data:
      // days with no sends render as zero.
      const dailyStats: NotificationDailyStat[] = Array.from(
        { length: 7 },
        (_, i) => {
          const day = subDays(new Date(), 6 - i);
          const key = format(day, "yyyy-MM-dd");
          const dayRows = notifications.filter(
            (n) => format(new Date(n.sent_at), "yyyy-MM-dd") === key
          );
          return {
            date: format(day, "MMM d"),
            emails: dayRows.filter((n) => n.type === "email").length,
            sms: dayRows.filter((n) => n.type === "sms").length,
            push: dayRows.filter((n) => n.type === "push").length,
          };
        }
      );

      const totalSent = notifications.length;
      const delivered = notifications.filter(
        (n) => n.status === "delivered" || n.status === "opened"
      ).length;
      const opened = notifications.filter((n) => n.status === "opened").length;
      const failed = notifications.filter((n) => n.status === "failed").length;

      return { notifications, dailyStats, totalSent, delivered, opened, failed };
    },
  });
}
