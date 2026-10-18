/**
 * System Notifications Dashboard
 * View and manage system-wide notifications
 */

import NotificationsIcon from "@mui/icons-material/Notifications";
import { ErrorState } from "@/components/shared/ErrorState";
import WarningIcon from "@mui/icons-material/Warning";
import ErrorIcon from "@mui/icons-material/Error";
import InfoIcon from "@mui/icons-material/Info";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useSystemNotifications } from "@/hooks/useSystemNotifications";
import { format } from "date-fns";

import Box from "@mui/material/Box";

export default function SystemNotificationsDashboard() {
  const { notifications, isLoading, markAsRead, unreadCount, error, refetch } = useSystemNotifications();

  if (isLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress size={32} sx={{ color: 'primary.main' }} /></Box>;
  }

  if (error) {
    // INV-TRUTH-001: the backend rejection leaves every notification count
    // unknown; keep the error distinct from the dashboard's genuine zero state.
    return (
      <ErrorState
        error={error}
        title="Failed to load"
        message="Please try again or contact support."
        retry={() => void refetch()}
      />
    );
  }
  const typedNotifs = (notifications || []) as Array<{ id: string; title: string; message: string; notification_type?: string; priority?: string; is_read?: boolean; created_at: string }>;
  const urgentCount = typedNotifs.filter(n => n.priority === "urgent" || n.priority === "high").length;
  const _warningCount = typedNotifs.filter(n => n.notification_type === "warning").length;
  const errorCount = typedNotifs.filter(n => n.notification_type === "error").length;

  const typeColors: Record<string, "default" | "secondary" | "destructive" | "outline" | "success" | "warning"> = { info: "secondary", warning: "warning", error: "destructive", maintenance: "secondary" };
  const priorityColors: Record<string, "default" | "secondary" | "destructive" | "outline" | "success" | "warning"> = { low: "outline", medium: "secondary", high: "warning", urgent: "destructive" };
  const typeIcons: Record<string, React.ReactNode> = { info: <InfoIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />, warning: <WarningIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />, error: <ErrorIcon sx={{ height: 16, width: 16, color: 'error.main' }} />, maintenance: <NotificationsIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} /> };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="System Notifications" description="View system notifications" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total</CardTitle>
            <NotificationsIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{typedNotifs.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Unread</CardTitle>
            <NotificationsIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'orange.600' }}>{unreadCount}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Urgent</CardTitle>
            <WarningIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'red.600' }}>{urgentCount}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Errors</CardTitle>
            <ErrorIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'red.600' }}>{errorCount}</Box></CardContent>
        </Card>
      </Box>

      <Card>
        <CardHeader><CardTitle>Notifications</CardTitle><CardDescription>{typedNotifs.length} notifications</CardDescription></CardHeader>
        <CardContent>
          {typedNotifs.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Title</TableHead><TableHead>Message</TableHead><TableHead sx={{ textAlign: 'center' }}>Type</TableHead><TableHead sx={{ textAlign: 'center' }}>Priority</TableHead><TableHead sx={{ textAlign: 'center' }}>Actions</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedNotifs.slice(0, 15).map((n) => (
                  <TableRow key={n.id} sx={!n.is_read ? { bgcolor: 'primary.50' } : {}}>
                    <TableCell>{format(new Date(n.created_at), "MMM d, h:mm a")}</TableCell>
                    <TableCell sx={{ fontWeight: 500, display: 'flex', alignItems: 'center', gap: 1 }}>{typeIcons[n.notification_type || "info"]} {n.title}</TableCell>
                    <TableCell sx={{ maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{n.message}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}><Badge variant={typeColors[n.notification_type || "info"]}>{n.notification_type || "info"}</Badge></TableCell>
                    <TableCell sx={{ textAlign: 'center' }}><Badge variant={priorityColors[n.priority || "low"]}>{n.priority || "low"}</Badge></TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>
                      {!n.is_read && <Button size="sm" variant="outline" onClick={() => markAsRead(n.id)}><CheckCircleIcon sx={{ height: 16, width: 16, mr: 0.5 }} /> Read</Button>}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><NotificationsIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No notifications</p></Box>)}
        </CardContent>
      </Card>
    </Box>
  );
}
