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
import Box from "@mui/material/Box";

interface Notification { id: string; subject?: string | null; body: string; channel: string; status: string; sent_at?: string | null; created_at: string; }

export default function NotificationsCenter() {
  const { t } = useTranslation('pages');
  const { data: notifications, isLoading, error: notificationsError } = useNotifications(50);
  const { data: unreadCount, error: unreadCountError } = useUnreadNotificationsCount();
  const markAllAsRead = useMarkAllNotificationsAsRead();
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
  const typedNotifications = (notifications || []) as Notification[];
  const sent = typedNotifications.filter(n => n.status === "sent");
  const pending = typedNotifications.filter(n => n.status === "pending");
  const channels = [...new Set(typedNotifications.map(n => n.channel))];

  const statusColors: Record<string, string> = { sent: "bg-green-100 text-green-800", pending: "bg-yellow-100 text-yellow-800", failed: "bg-red-100 text-red-800" };
  const channelColors: Record<string, string> = { email: "bg-blue-100 text-blue-800", sms: "bg-purple-100 text-purple-800", push: "bg-orange-100 text-orange-800" };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Notifications Center" description="View and manage notifications" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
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
            <EmailIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'red.600' }}>{unreadCount || 0}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Sent</CardTitle>
            <MarkEmailReadIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{sent.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Pending</CardTitle>
            <NotificationsIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'yellow.600' }}>{pending.length}</Box></CardContent>
        </Card>
      </Box>

      <Card>
        <CardHeader>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div><CardTitle>Recent Notifications</CardTitle><CardDescription>{typedNotifications.length} notifications • {channels.length} channels</CardDescription></div>
            <Button onClick={() => markAllAsRead.mutate()} disabled={markAllAsRead.isPending} variant="outline">
              {markAllAsRead.isPending ? <CircularProgress size={16} sx={{ mr: 1 }} /> : <MarkEmailReadIcon sx={{ mr: 1, height: 16, width: 16 }} />}
              Mark All Read
            </Button>
          </Box>
        </CardHeader>
        <CardContent>
          {typedNotifications.length > 0 ? (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
              {typedNotifications.slice(0, 20).map((n) => (
                <Box key={n.id} sx={{ display: 'flex', alignItems: 'flex-start', gap: 2, p: 1.5, bgcolor: 'gray.50', borderRadius: '8px' }}>
                  <Box sx={{ flex: 1 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5 }}>
                      <Box component="span" sx={{ fontWeight: 500 }}>{n.subject || "No subject"}</Box>
                      <Badge className={channelColors[n.channel] || ""}>{n.channel}</Badge>
                      <Badge className={statusColors[n.status] || ""}>{n.status}</Badge>
                    </Box>
                    <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{n.body.slice(0, 100)}{n.body.length > 100 ? "..." : ""}</Box>
                    <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>{format(new Date(n.created_at), "MMM d, yyyy h:mm a")}</Box>
                  </Box>
                  <Button size="sm" variant="ghost" onClick={() => deleteNotification.mutate(n.id)}>
                    <DeleteIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
                  </Button>
                </Box>
              ))}
            </Box>
          ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><NotificationsIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No notifications</p></Box>)}
        </CardContent>
      </Card>
    </Box>
  );
}
