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
import Box from "@mui/material/Box";

interface Notification { id: string; subject: string | null; body: string; channel: string; status: string; sent_at: string | null; created_at: string; }

export default function NotificationCenter() {
  const { t } = useTranslation('pages');
  const { data: notifications, isLoading, error: notificationsError } = useNotifications(50);
  const { data: unreadCount, error: unreadCountError } = useUnreadNotificationsCount();
  const markAllRead = useMarkAllNotificationsAsRead();
  const markRead = useMarkNotificationAsRead();
  const deleteNotification = useDeleteNotification();

  if (isLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress sx={{ height: 32, width: 32, animation: 'spin 1s linear infinite', color: 'primary.main' }} /></Box>;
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
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Notification Center" description="View and manage your notifications" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total</CardTitle>
            <NotificationsIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{typedNotifications.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Unread</CardTitle>
            <NotificationsIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'red.600' }}>{(unreadCount as number) || unread.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Read</CardTitle>
            <MarkEmailReadIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{read.length}</Box></CardContent>
        </Card>
      </Box>

      <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
        <Button variant="outline" onClick={() => markAllRead.mutate()} disabled={markAllRead.isPending || unread.length === 0}>
          <MarkEmailReadIcon sx={{ height: 16, width: 16, mr: 1 }} />Mark All as Read
        </Button>
      </Box>

      <Card>
        <CardHeader><CardTitle>Notifications</CardTitle><CardDescription>{typedNotifications.length} total notifications</CardDescription></CardHeader>
        <CardContent>
          {typedNotifications.length > 0 ? (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
              {typedNotifications.map((notif) => (
                <Box key={notif.id} sx={{ p: 2, border: 1, borderColor: notif.status === "pending" ? 'primary.light' : 'divider', borderRadius: 1, bgcolor: notif.status === "pending" ? 'primary.50' : 'action.hover' }}>
                  <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 2 }}>
                    <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        {notif.status === "pending" && <Box component="span" sx={{ height: 8, width: 8, borderRadius: '50%', bgcolor: 'primary.main' }} />}
                        <Box component="span" sx={{ fontWeight: 500 }}>{notif.subject || "Notification"}</Box>
                        <Badge className={channelColors[notif.channel] || ""} variant="outline">{notif.channel}</Badge>
                      </Box>
                      <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{notif.body}</Box>
                      <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>{format(new Date(notif.sent_at || notif.created_at), "MMM d, yyyy h:mm a")}</Box>
                    </Box>
                    <Box sx={{ display: 'flex', gap: 0.5 }}>
                      {notif.status === "pending" && (
                        <Button size="icon" variant="ghost" onClick={() => markRead.mutate(notif.id)} disabled={markRead.isPending}>
                          <MarkEmailReadIcon sx={{ height: 16, width: 16 }} />
                        </Button>
                      )}
                      <Button size="icon" variant="ghost" onClick={() => deleteNotification.mutate(notif.id)} disabled={deleteNotification.isPending}>
                        <DeleteIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
                      </Button>
                    </Box>
                  </Box>
                </Box>
              ))}
            </Box>
          ) : (
            <Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>
              <NotificationsIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} />
              <p>No notifications</p>
            </Box>
          )}
        </CardContent>
      </Card>
    </Box>
  );
}
