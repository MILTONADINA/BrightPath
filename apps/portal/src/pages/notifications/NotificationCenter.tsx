/**
 * Notification Center
 * View and manage all notifications
 */

import { useState } from "react";
import { onActivate } from "@/lib/a11y/activate";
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

import Box from "@mui/material/Box";

const channelIcons: Record<string, React.ElementType> = {
  email: EmailIcon,
  sms: SmsIcon,
  push: NotificationsActiveIcon,
  in_app: NotificationsIcon,
};
const NOTIFICATION_PAGE_LIMIT = 100;

export default function NotificationCenter() {

  const [deleteNotificationId, setDeleteNotificationId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState("all");

  const { data: notifications, isLoading, error, } = useNotifications(NOTIFICATION_PAGE_LIMIT);
  const { data: unreadCount, } = useUnreadNotificationsCount();
  const markAsReadMutation = useMarkNotificationAsRead();
  const markAllAsReadMutation = useMarkAllNotificationsAsRead();
  const deleteMutation = useDeleteNotification();

  const filteredNotifications = notifications?.filter((notification) => {
    if (activeTab === "unread") return notification.status === "pending";
    if (activeTab === "read") return notification.status === "sent" || notification.status === "read";
    return true;
  });
  // INV-TRUTH-004: the list is capped; only unreadCount is a complete aggregate.
  const readShown = notifications?.filter((notification) => notification.status !== "pending").length ?? 0;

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
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
        <CircularProgress size={32} sx={{ color: 'primary.main' }} />
      </Box>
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
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader
        title="Notification Center"
        description="View and manage your notifications"
      />

      {/* Summary Stats */}
      <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Notifications loaded (100 maximum)</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{notifications?.length || 0}</Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'primary.main' }}>Unread</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'blue.600' }}>{unreadCount ?? "—"}</Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'success.main' }}>Read (100 most recent)</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>
              {readShown}
            </Box>
          </CardContent>
        </Card>
      </Box>

      {/* Actions */}
      <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
        <Button
          variant="outline"
          onClick={handleMarkAllAsRead}
          disabled={markAllAsReadMutation.isPending || !unreadCount}
        >
          <DoneAllIcon sx={{ mr: 1, height: 16, width: 16 }} />
          Mark All as Read
        </Button>
      </Box>

      {/* Notifications Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="all">All</TabsTrigger>
          <TabsTrigger value="unread">
            Unread
            {unreadCount && unreadCount > 0 && (
              <Badge variant="destructive" sx={{ ml: 1 }}>
                {unreadCount}
              </Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="read">Read</TabsTrigger>
        </TabsList>

        <TabsContent value={activeTab} sx={{ mt: 2, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
          {filteredNotifications && filteredNotifications.length > 0 ? (
            filteredNotifications.map((notification) => {
              const ChannelIcon = channelIcons[notification.channel] || NotificationsIcon;
              const isUnread = notification.status === "pending";

              return (
                <Card
                  key={notification.id}
                  sx={{ cursor: 'pointer', transition: 'box-shadow 150ms', '&:hover': { boxShadow: 1 }, ...(isUnread ? { borderLeft: '4px solid', borderLeftColor: 'primary.main', bgcolor: 'primary.50' } : {}) }}
                  onClick={() => isUnread && handleMarkAsRead(notification.id)} role="button" tabIndex={0} onKeyDown={onActivate(() => { if (isUnread) handleMarkAsRead(notification.id); })}>
                  <CardContent sx={{ py: 2 }}>
                    <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 2 }}>
                      <Box sx={{ p: 1, borderRadius: '50%', bgcolor: isUnread ? 'primary.50' : 'action.hover' }}>
                        <ChannelIcon sx={{ height: 20, width: 20, color: isUnread ? 'primary.main' : 'text.secondary' }} />
                      </Box>
                      <Box sx={{ flex: 1, minWidth: 0 }}>
                        <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 1 }}>
                          <div>
                            <Box component="h4" sx={{ fontSize: '0.875rem', fontWeight: isUnread ? 600 : 500 }}>
                              {notification.subject || "Notification"}
                            </Box>
                            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mt: 0.5, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                              {notification.body}
                            </Box>
                          </div>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexShrink: 0 }}>
                            <Box component="span" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                              {notification.created_at
                                ? formatDistanceToNow(new Date(notification.created_at), {
                                    addSuffix: true,
                                  })
                                : ""}
                            </Box>
                            <Button
                              variant="ghost"
                              size="icon"
                              sx={{ height: 32, width: 32, color: 'text.secondary', '&:hover': { color: 'error.main' } }}
                              onClick={(e) => {
                                e.stopPropagation();
                                setDeleteNotificationId(notification.id);
                              }}
                              aria-label={`Delete notification: ${notification.subject||"notification"}`}
                            >
                              <DeleteIcon sx={{ height: 16, width: 16 }} />
                            </Button>
                          </Box>
                        </Box>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 1 }}>
                          <Badge variant="outline" sx={{ fontSize: '0.75rem' }}>
                            {notification.channel}
                          </Badge>
                          {notification.sent_at && (
                            <Box component="span" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                              Sent: {format(new Date(notification.sent_at), "MMM d, yyyy h:mm a")}
                            </Box>
                          )}
                        </Box>
                      </Box>
                    </Box>
                  </CardContent>
                </Card>
              );
            })
          ) : (
            <Card>
              <CardContent sx={{ py: 6, textAlign: 'center', color: 'text.secondary' }}>
                <NotificationsIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} />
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
              sx={{ bgcolor: 'error.main', color: 'error.contrastText', '&:hover': { bgcolor: 'error.dark' } }}
              onClick={handleDelete}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Box>
  );
}
