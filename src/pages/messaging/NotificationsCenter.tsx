/**
 * Notifications Center
 * View and manage notifications
 */

import NotificationsIcon from "@mui/icons-material/Notifications";
import { ErrorState } from "@/components/shared/ErrorState";
import MarkEmailReadIcon from "@mui/icons-material/MarkEmailRead";
import DeleteIcon from "@mui/icons-material/Delete";
import EmailIcon from "@mui/icons-material/Email";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useNotifications, useUnreadNotificationsCount, useMarkAllNotificationsAsRead, useDeleteNotification } from "@/hooks/useNotifications";
import { format } from "date-fns";
import { useTranslation } from "react-i18next";

interface Notification { id: string; subject?: string | null; body: string; channel: string; status: string; sent_at?: string | null; created_at: string; }

export default function NotificationsCenter() {
  const { t } = useTranslation('pages');
  const { data: notifications, isLoading, error: notificationsError } = useNotifications(50);
  const { data: unreadCount, error: unreadCountError } = useUnreadNotificationsCount();
  const markAllAsRead = useMarkAllNotificationsAsRead();
  const deleteNotification = useDeleteNotification();

  if (isLoading) {
    return <div className="flex items-center justify-center min-h-[400px]"><CircularProgress className="h-8 w-8 animate-spin text-primary" /></div>;
  }


  // Error state
  if (error) {
    return (
      <ErrorState
        error={error}
        title="Failed to load"
        message="Please try again or contact support."
      />
    );
  }
  const typedNotifications = (notifications || []) as Notification[];
  const sent = typedNotifications.filter(n => n.status === "sent");
  const pending = typedNotifications.filter(n => n.status === "pending");
  const channels = [...new Set(typedNotifications.map(n => n.channel))];

  const statusColors: Record<string, string> = { sent: "bg-green-100 text-green-800", pending: "bg-yellow-100 text-yellow-800", failed: "bg-red-100 text-red-800" };
  const channelColors: Record<string, string> = { email: "bg-blue-100 text-blue-800", sms: "bg-purple-100 text-purple-800", push: "bg-orange-100 text-orange-800" };

  return (
    <div className="space-y-6">
      <PageHeader title="Notifications Center" description="View and manage notifications" />

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total</CardTitle>
            <NotificationsIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{typedNotifications.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Unread</CardTitle>
            <EmailIcon className="h-4 w-4 text-red-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-red-600">{unreadCount || 0}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Sent</CardTitle>
            <MarkEmailReadIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">{sent.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Pending</CardTitle>
            <NotificationsIcon className="h-4 w-4 text-yellow-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-yellow-600">{pending.length}</div></CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div><CardTitle>Recent Notifications</CardTitle><CardDescription>{typedNotifications.length} notifications • {channels.length} channels</CardDescription></div>
            <Button onClick={() => markAllAsRead.mutate()} disabled={markAllAsRead.isPending} variant="outline">
              {markAllAsRead.isPending ? <CircularProgress size={16} className="mr-2" /> : <MarkEmailReadIcon className="mr-2 h-4 w-4" />}
              Mark All Read
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {typedNotifications.length > 0 ? (
            <div className="space-y-3">
              {typedNotifications.slice(0, 20).map((n) => (
                <div key={n.id} className="flex items-start gap-4 p-3 bg-gray-50 rounded-lg">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-medium">{n.subject || "No subject"}</span>
                      <Badge className={channelColors[n.channel] || ""}>{n.channel}</Badge>
                      <Badge className={statusColors[n.status] || ""}>{n.status}</Badge>
                    </div>
                    <p className="text-sm text-muted-foreground">{n.body.slice(0, 100)}{n.body.length > 100 ? "..." : ""}</p>
                    <p className="text-xs text-muted-foreground mt-1">{format(new Date(n.created_at), "MMM d, yyyy h:mm a")}</p>
                  </div>
                  <Button size="sm" variant="ghost" onClick={() => deleteNotification.mutate(n.id)}>
                    <DeleteIcon className="h-4 w-4 text-red-500" />
                  </Button>
                </div>
              ))}
            </div>
          ) : (<div className="text-center py-12 text-muted-foreground"><NotificationsIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No notifications</p></div>)}
        </CardContent>
      </Card>
    </div>
  );
}
