import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import BuildIcon from "@mui/icons-material/Build";
import CancelIcon from "@mui/icons-material/Cancel";
import InfoIcon from "@mui/icons-material/Info";
import NotificationsIcon from "@mui/icons-material/Notifications";
import WarningIcon from "@mui/icons-material/Warning";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useSystemNotifications } from "@/hooks/useSystemNotifications";
import { formatDistanceToNow } from "date-fns";
import { Box } from "@mui/material";
import { ErrorState } from "@/components/shared/ErrorState";

export const SystemNotificationsList = ({ tenantId }: { tenantId?: string }) => {
  const { notifications, isLoading, error, refetch, markAsRead } = useSystemNotifications(tenantId);

  if (isLoading) {
    return <div>Loading notifications...</div>;
  }

  if (error) {
    // INV-TRUTH-001: this second consumer shares the same read; it must not
    // render "No notifications" when the backend rejected the request.
    return (
      <ErrorState
        error={error}
        title="System notifications unavailable"
        retry={() => void refetch()}
      />
    );
  }

  const getNotificationIcon = (type: string) => {
    switch (type) {
      case "info":
        return <InfoIcon sx={{ height: 16, width: 16 }} />;
      case "warning":
        return <WarningIcon sx={{ height: 16, width: 16 }} />;
      case "error":
        return <CancelIcon sx={{ height: 16, width: 16 }} />;
      case "maintenance":
        return <BuildIcon sx={{ height: 16, width: 16 }} />;
      default:
        return <NotificationsIcon sx={{ height: 16, width: 16 }} />;
    }
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case "urgent":
        return "destructive";
      case "high":
        return "destructive";
      case "medium":
        return "default";
      case "low":
        return "secondary";
      default:
        return "default";
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <NotificationsIcon sx={{ height: 20, width: 20 }} />
          System Notifications
        </CardTitle>
        <CardDescription>Important system updates and alerts</CardDescription>
      </CardHeader>
      <CardContent>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {notifications?.map((notification) => (
            <Box
              key={notification.id}
              sx={{
                display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between',
                borderBottom: '1px solid', pb: 2,
                ...(notification.is_read ? {} : { bgcolor: 'rgba(0,0,0,0.04)', p: 1.5, borderRadius: 2 }),
              }}
            >
              <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  {getNotificationIcon(notification.notification_type)}
                  <Badge variant={getPriorityColor(notification.priority)}>
                    {notification.priority}
                  </Badge>
                  <Badge variant="outline">{notification.notification_type}</Badge>
                </Box>
                <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>{notification.title}</Box>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{notification.message}</Box>
                <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                  {formatDistanceToNow(new Date(notification.created_at), { addSuffix: true })}
                </Box>
              </Box>
              {!notification.is_read && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => markAsRead(notification.id)}
                >
                  Mark as read
                </Button>
              )}
            </Box>
          ))}
          {(!notifications || notifications.length === 0) && (
            <Box sx={{ textAlign: 'center', color: 'text.secondary', py: 4 }}>
              <NotificationsIcon sx={{ height: 32, width: 32, mx: 'auto', mb: 1 }} />
              <p>No notifications</p>
            </Box>
          )}
        </Box>
      </CardContent>
    </Card>
  );
};
