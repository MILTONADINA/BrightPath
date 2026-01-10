/**
 * Notification Center
 * View and manage user notifications
 */

import NotificationsIcon from "@mui/icons-material/Notifications";
import { ErrorState } from "@/components/shared/ErrorState";
import MarkEmailReadIcon from "@mui/icons-material/MarkEmailRead";
import DeleteIcon from "@mui/icons-material/Delete";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useNotifications, useUnreadNotificationsCount, useMarkAllNotificationsAsRead, useMarkNotificationAsRead, useDeleteNotification } from "@/hooks/useNotifications";
import { format } from "date-fns";
import { useTranslation } from "react-i18next";

interface Notification { id: string; subject: string | null; body: string; channel: string; status: string; sent_at: string | null; created_at: string; }

export default function NotificationCenter() {
  const { t } = useTranslation('pages');
  const { data: notifications, isLoading, error: notificationsError } = useNotifications(50);
  const { data: unreadCount, error: unreadCountError } = useUnreadNotificationsCount();
  const markAllRead = useMarkAllNotificationsAsRead();
  const markRead = useMarkNotificationAsRead();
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
  const typedNotifications = (notifications || []) as unknown as Notification[];
  const unread = typedNotifications.filter(n => n.status === "pending");
  const read = typedNotifications.filter(n => n.status !== "pending");

  const channelColors: Record<string, string> = { email: "bg-blue-100 text-blue-800", sms: "bg-green-100 text-green-800", push: "bg-purple-100 text-purple-800", in_app: "bg-orange-100 text-orange-800" };

  return (
    <div className="space-y-6">
      <PageHeader title="Notification Center" description="View and manage your notifications" />

      <div className="grid gap-4 md:grid-cols-3">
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
            <NotificationsIcon className="h-4 w-4 text-red-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-red-600">{(unreadCount as number) || unread.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Read</CardTitle>
            <MarkEmailReadIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">{read.length}</div></CardContent>
        </Card>
      </div>

      <div className="flex justify-end">
        <Button variant="outline" onClick={() => markAllRead.mutate()} disabled={markAllRead.isPending || unread.length === 0}>
          <MarkEmailReadIcon className="h-4 w-4 mr-2" />Mark All as Read
        </Button>
      </div>

      <Card>
        <CardHeader><CardTitle>Notifications</CardTitle><CardDescription>{typedNotifications.length} total notifications</CardDescription></CardHeader>
        <CardContent>
          {typedNotifications.length > 0 ? (
            <div className="space-y-3">
              {typedNotifications.map((notif) => (
                <div key={notif.id} className={`p-4 border rounded-lg ${notif.status === "pending" ? "bg-blue-50 border-blue-200" : "bg-muted/30"}`}>
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 space-y-1">
                      <div className="flex items-center gap-2">
                        {notif.status === "pending" && <span className="h-2 w-2 rounded-full bg-blue-500" />}
                        <span className="font-medium">{notif.subject || "Notification"}</span>
                        <Badge className={channelColors[notif.channel] || ""} variant="outline">{notif.channel}</Badge>
                      </div>
                      <p className="text-sm text-muted-foreground">{notif.body}</p>
                      <p className="text-xs text-muted-foreground">{format(new Date(notif.sent_at || notif.created_at), "MMM d, yyyy h:mm a")}</p>
                    </div>
                    <div className="flex gap-1">
                      {notif.status === "pending" && (
                        <Button size="icon" variant="ghost" onClick={() => markRead.mutate(notif.id)} disabled={markRead.isPending}>
                          <MarkEmailReadIcon className="h-4 w-4" />
                        </Button>
                      )}
                      <Button size="icon" variant="ghost" onClick={() => deleteNotification.mutate(notif.id)} disabled={deleteNotification.isPending}>
                        <DeleteIcon className="h-4 w-4 text-red-500" />
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-12 text-muted-foreground">
              <NotificationsIcon className="h-12 w-12 mx-auto mb-4 opacity-20" />
              <p>No notifications</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
