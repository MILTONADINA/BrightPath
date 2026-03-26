import { useQuery } from "@tanstack/react-query";
import { subDays, format } from "date-fns";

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

export function usePlatformNotifications() {
  return useQuery({
    queryKey: ["platform-notifications"],
    queryFn: async () => {
      // Simulated notification data
      const notifications: Notification[] = [
        { id: "notif-1", type: "email", subject: "Welcome to BrightPath", recipient: "admin@school1.edu", tenant_name: "School 1", status: "opened", sent_at: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(), opened_at: new Date(Date.now() - 1 * 60 * 60 * 1000).toISOString() },
        { id: "notif-2", type: "sms", subject: "Payment Reminder", recipient: "+254712345678", tenant_name: "School 2", status: "delivered", sent_at: new Date(Date.now() - 4 * 60 * 60 * 1000).toISOString() },
        { id: "notif-3", type: "email", subject: "New Feature Announcement", recipient: "admin@school3.edu", tenant_name: "School 3", status: "sent", sent_at: new Date(Date.now() - 6 * 60 * 60 * 1000).toISOString() },
        { id: "notif-4", type: "push", subject: "System Maintenance", recipient: "all-users", status: "delivered", sent_at: new Date(Date.now() - 12 * 60 * 60 * 1000).toISOString() },
        { id: "notif-5", type: "email", subject: "Invoice #1234", recipient: "accounts@school4.edu", tenant_name: "School 4", status: "failed", sent_at: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(), error_message: "Invalid email address" },
        { id: "notif-6", type: "sms", subject: "Fee Reminder", recipient: "+254701234567", tenant_name: "School 5", status: "delivered", sent_at: new Date(Date.now() - 36 * 60 * 60 * 1000).toISOString() },
        { id: "notif-7", type: "email", subject: "Report Ready", recipient: "principal@school6.edu", tenant_name: "School 6", status: "opened", sent_at: new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString() },
        { id: "notif-8", type: "in-app", subject: "Profile Update Required", recipient: "user-123", status: "delivered", sent_at: new Date(Date.now() - 72 * 60 * 60 * 1000).toISOString() },
      ];

      // Daily stats
      const dailyStats = Array.from({ length: 7 }, (_, i) => {
        const date = subDays(new Date(), 6 - i);
        return {
          date: format(date, "MMM d"),
          emails: Math.floor(Math.random() * 500) + 100,
          sms: Math.floor(Math.random() * 200) + 50,
          push: Math.floor(Math.random() * 100) + 20,
        };
      });

      const totalSent = notifications.length;
      const delivered = notifications.filter(n => n.status === "delivered" || n.status === "opened").length;
      const opened = notifications.filter(n => n.status === "opened").length;
      const failed = notifications.filter(n => n.status === "failed").length;

      return { notifications, dailyStats, totalSent, delivered, opened, failed };
    },
  });
}
