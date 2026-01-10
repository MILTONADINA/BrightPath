/**
 * Notification Center
 * View and manage all notifications
 */

import { useState } from "react";
import { ErrorState } from "@/components/shared/ErrorState";
import NotificationsIcon from "@mui/icons-material/Notifications";
import DoneAllIcon from "@mui/icons-material/DoneAll";
import DeleteIcon from "@mui/icons-material/Delete";
import EmailIcon from "@mui/icons-material/Email";
import SmsIcon from "@mui/icons-material/Sms";
import NotificationsActiveIcon from "@mui/icons-material/NotificationsActive";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  useNotifications,
  useUnreadNotificationsCount,
  useMarkNotificationAsRead,
  useMarkAllNotificationsAsRead,
  useDeleteNotification,
} from "@/hooks/useNotifications";
import { format, formatDistanceToNow } from "date-fns";
import { useTranslation } from "react-i18next";

const channelIcons: Record<string, React.ElementType> = {
  email: EmailIcon,
  sms: SmsIcon,
  push: NotificationsActiveIcon,
  in_app: NotificationsIcon,
};

export default function NotificationCenter() {
  const { t } = useTranslation('pages');
  const [deleteNotificationId, setDeleteNotificationId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState("all");

  const { data: notifications, isLoading, error: notificationsError } = useNotifications(100);
  const { data: unreadCount, error: unreadCountError } = useUnreadNotificationsCount();
  const markAsReadMutation = useMarkNotificationAsRead();
  const markAllAsReadMutation = useMarkAllNotificationsAsRead();
  const deleteMutation = useDeleteNotification();

  const filteredNotifications = notifications?.filter((notification) => {
    if (activeTab === "unread") return notification.status === "pending";
    if (activeTab === "read") return notification.status === "sent" || notification.status === "read";
    return true;
  });

  const handleMarkAsRead = (id: string) => {
    markAsReadMutation.mutate(id);
  };

  const handleMarkAllAsRead = () => {
    markAllAsReadMutation.mutate();
  };

  const handleDelete = () => {
    if (deleteNotificationId) {
      deleteMutation.mutate(deleteNotificationId);
      setDeleteNotificationId(null);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <CircularProgress className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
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
  return (
    <div className="space-y-6">
      <PageHeader
        title="Notification Center"
        description="View and manage your notifications"
      />

      {/* Summary Stats */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Total Notifications</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{notifications?.length || 0}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-blue-600">Unread</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-blue-600">{unreadCount || 0}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-green-600">Read</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">
              {(notifications?.length || 0) - (unreadCount || 0)}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Actions */}
      <div className="flex justify-end">
        <Button
          variant="outline"
          onClick={handleMarkAllAsRead}
          disabled={markAllAsReadMutation.isPending || !unreadCount}
        >
          <DoneAllIcon className="mr-2 h-4 w-4" />
          Mark All as Read
        </Button>
      </div>

      {/* Notifications Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="all">All</TabsTrigger>
          <TabsTrigger value="unread">
            Unread
            {unreadCount && unreadCount > 0 && (
              <Badge variant="destructive" className="ml-2">
                {unreadCount}
              </Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="read">Read</TabsTrigger>
        </TabsList>

        <TabsContent value={activeTab} className="mt-4 space-y-3">
          {filteredNotifications && filteredNotifications.length > 0 ? (
            filteredNotifications.map((notification) => {
              const ChannelIcon = channelIcons[notification.channel] || NotificationsIcon;
              const isUnread = notification.status === "pending";

              return (
                <Card
                  key={notification.id}
                  className={`cursor-pointer hover:shadow-sm transition-shadow ${
                    isUnread ? "border-l-4 border-l-primary bg-primary/5" : ""
                  }`}
                  onClick={() => isUnread && handleMarkAsRead(notification.id)}
                >
                  <CardContent className="py-4">
                    <div className="flex items-start gap-4">
                      <div className={`p-2 rounded-full ${isUnread ? "bg-primary/10" : "bg-muted"}`}>
                        <ChannelIcon className={`h-5 w-5 ${isUnread ? "text-primary" : "text-muted-foreground"}`} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h4 className={`text-sm ${isUnread ? "font-semibold" : "font-medium"}`}>
                              {notification.subject || "Notification"}
                            </h4>
                            <p className="text-sm text-muted-foreground mt-1 line-clamp-2">
                              {notification.body}
                            </p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="text-xs text-muted-foreground">
                              {notification.created_at
                                ? formatDistanceToNow(new Date(notification.created_at), {
                                    addSuffix: true,
                                  })
                                : ""}
                            </span>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 text-muted-foreground hover:text-destructive"
                              onClick={(e) => {
                                e.stopPropagation();
                                setDeleteNotificationId(notification.id);
                              }}
                              aria-label={`Delete notification: ${notification.subject||"notification"}`}
                            >
                              <DeleteIcon className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 mt-2">
                          <Badge variant="outline" className="text-xs">
                            {notification.channel}
                          </Badge>
                          {notification.sent_at && (
                            <span className="text-xs text-muted-foreground">
                              Sent: {format(new Date(notification.sent_at), "MMM d, yyyy h:mm a")}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })
          ) : (
            <Card>
              <CardContent className="py-12 text-center text-muted-foreground">
                <NotificationsIcon className="h-12 w-12 mx-auto mb-4 opacity-20" />
                <p>No notifications {activeTab !== "all" ? `marked as ${activeTab}` : ""}</p>
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>

      {/* Delete Confirmation */}
      <AlertDialog open={!!deleteNotificationId} onOpenChange={() => setDeleteNotificationId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Notification?</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. This notification will be permanently deleted.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={handleDelete}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
