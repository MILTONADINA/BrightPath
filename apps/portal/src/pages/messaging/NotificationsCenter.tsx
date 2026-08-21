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

import Box from "@mui/material/Box";

interface Notification { id: string; subject?: string | null; body: string; channel: string; status: string; sent_at?: string | null; created_at: string; }
const NOTIFICATION_PAGE_LIMIT = 50;

export default function NotificationsCenter() {

  const { data: notifications, isLoading, error, } = useNotifications(NOTIFICATION_PAGE_LIMIT);
  const { data: unreadCount, } = useUnreadNotificationsCount();
  const markAllAsRead = useMarkAllNotificationsAsRead();
  const deleteNotification = useDeleteNotification();

  if (isLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress size={32} sx={{ color: 'primary.main' }} /></Box>;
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
  // INV-TRUTH-004: this hook returns one capped page; page-derived counts must say so.
  // The mapper normalizes status to only "read" | "pending", so count read
  // (delivered/acknowledged) notifications here — a filter on "sent" is dead.
  const read = typedNotifications.filter(n => n.status === "read");
  const pending = typedNotifications.filter(n => n.status === "pending");
  const channels = [...new Set(typedNotifications.map(n => n.channel))];

  const statusColors: Record<string, "default" | "secondary" | "destructive" | "outline" | "success" | "warning"> = { read: "success", pending: "warning" };
  const channelColors: Record<string, "default" | "secondary" | "destructive" | "outline" | "success" | "warning"> = { email: "secondary", sms: "secondary", push: "warning" };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Notifications Center" description="View and manage notifications" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Notifications loaded (50 maximum)</CardTitle>
            <NotificationsIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{typedNotifications.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Unread</CardTitle>
            <EmailIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'red.600' }}>{unreadCount ?? "—"}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Read (50 most recent)</CardTitle>
            <MarkEmailReadIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{read.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Pending (50 most recent)</CardTitle>
            <NotificationsIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'yellow.600' }}>{pending.length}</Box></CardContent>
        </Card>
      </Box>

      <Card>
        <CardHeader>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div><CardTitle>Recent Notifications</CardTitle><CardDescription>Showing {Math.min(typedNotifications.length, 20)} of {typedNotifications.length} loaded (50 maximum) • {channels.length} channels</CardDescription></div>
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
                      <Badge variant={channelColors[n.channel] || "outline"}>{n.channel}</Badge>
                      <Badge variant={statusColors[n.status] || "outline"}>{n.status}</Badge>
                    </Box>
                    <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{n.body.slice(0, 100)}{n.body.length > 100 ? "..." : ""}</Box>
                    <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>{format(new Date(n.created_at), "MMM d, yyyy h:mm a")}</Box>
                  </Box>
                  <Button aria-label="Delete" size="sm" variant="ghost" onClick={() => deleteNotification.mutate(n.id)}>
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
