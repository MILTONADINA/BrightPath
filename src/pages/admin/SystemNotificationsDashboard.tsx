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
import { useTranslation } from "react-i18next";

export default function SystemNotificationsDashboard() {
  const { t } = useTranslation('pages');
  const { notifications, isLoading, markAsRead, unreadCount, error } = useSystemNotifications();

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
  const typedNotifs = (notifications || []) as Array<{ id: string; title: string; message: string; notification_type?: string; priority?: string; is_read?: boolean; created_at: string }>;
  const urgentCount = typedNotifs.filter(n => n.priority === "urgent" || n.priority === "high").length;
  const warningCount = typedNotifs.filter(n => n.notification_type === "warning").length;
  const errorCount = typedNotifs.filter(n => n.notification_type === "error").length;

  const typeColors: Record<string, string> = { info: "bg-blue-100 text-blue-800", warning: "bg-yellow-100 text-yellow-800", error: "bg-red-100 text-red-800", maintenance: "bg-purple-100 text-purple-800" };
  const priorityColors: Record<string, string> = { low: "bg-gray-100 text-gray-800", medium: "bg-blue-100 text-blue-800", high: "bg-orange-100 text-orange-800", urgent: "bg-red-100 text-red-800" };
  const typeIcons: Record<string, React.ReactNode> = { info: <InfoIcon className="h-4 w-4 text-blue-500" />, warning: <WarningIcon className="h-4 w-4 text-yellow-500" />, error: <ErrorIcon className="h-4 w-4 text-red-500" />, maintenance: <NotificationsIcon className="h-4 w-4 text-purple-500" /> };

  return (
    <div className="space-y-6">
      <PageHeader title="System Notifications" description="View system notifications" />

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total</CardTitle>
            <NotificationsIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{typedNotifs.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Unread</CardTitle>
            <NotificationsIcon className="h-4 w-4 text-orange-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-orange-600">{unreadCount}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Urgent</CardTitle>
            <WarningIcon className="h-4 w-4 text-red-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-red-600">{urgentCount}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Errors</CardTitle>
            <ErrorIcon className="h-4 w-4 text-red-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-red-600">{errorCount}</div></CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Notifications</CardTitle><CardDescription>{typedNotifs.length} notifications</CardDescription></CardHeader>
        <CardContent>
          {typedNotifs.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Title</TableHead><TableHead>Message</TableHead><TableHead className="text-center">Type</TableHead><TableHead className="text-center">Priority</TableHead><TableHead className="text-center">Actions</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedNotifs.slice(0, 15).map((n) => (
                  <TableRow key={n.id} className={!n.is_read ? "bg-blue-50" : ""}>
                    <TableCell>{format(new Date(n.created_at), "MMM d, h:mm a")}</TableCell>
                    <TableCell className="font-medium flex items-center gap-2">{typeIcons[n.notification_type || "info"]} {n.title}</TableCell>
                    <TableCell className="max-w-[200px] truncate">{n.message}</TableCell>
                    <TableCell className="text-center"><Badge className={typeColors[n.notification_type || "info"] || ""}>{n.notification_type || "info"}</Badge></TableCell>
                    <TableCell className="text-center"><Badge className={priorityColors[n.priority || "low"] || ""}>{n.priority || "low"}</Badge></TableCell>
                    <TableCell className="text-center">
                      {!n.is_read && <Button size="sm" variant="outline" onClick={() => markAsRead(n.id)}><CheckCircleIcon className="h-4 w-4 mr-1" /> Read</Button>}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<div className="text-center py-12 text-muted-foreground"><NotificationsIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No notifications</p></div>)}
        </CardContent>
      </Card>
    </div>
  );
}
