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

export const SystemNotificationsList = ({ tenantId }: { tenantId?: string }) => {
  const { notifications, isLoading, markAsRead } = useSystemNotifications(tenantId);

  if (isLoading) {
    return <div>Loading notifications...</div>;
  }

  const getNotificationIcon = (type: string) => {
    switch (type) {
      case "info":
        return <InfoIcon className="h-4 w-4" />;
      case "warning":
        return <WarningIcon className="h-4 w-4" />;
      case "error":
        return <CancelIcon className="h-4 w-4" />;
      case "maintenance":
        return <BuildIcon className="h-4 w-4" />;
      default:
        return <NotificationsIcon className="h-4 w-4" />;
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
        <CardTitle className="flex items-center gap-2">
          <NotificationsIcon className="h-5 w-5" />
          System Notifications
        </CardTitle>
        <CardDescription>Important system updates and alerts</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {notifications?.map((notification) => (
            <div
              key={notification.id}
              className={`flex items-start justify-between border-b pb-4 last:border-0 ${
                !notification.is_read ? "bg-accent/20 p-3 rounded" : ""
              }`}
            >
              <div className="flex-1 space-y-2">
                <div className="flex items-center gap-2">
                  {getNotificationIcon(notification.notification_type)}
                  <Badge variant={getPriorityColor(notification.priority)}>
                    {notification.priority}
                  </Badge>
                  <Badge variant="outline">{notification.notification_type}</Badge>
                </div>
                <p className="text-sm font-medium">{notification.title}</p>
                <p className="text-sm text-muted-foreground">{notification.message}</p>
                <p className="text-xs text-muted-foreground">
                  {formatDistanceToNow(new Date(notification.created_at), { addSuffix: true })}
                </p>
              </div>
              {!notification.is_read && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => markAsRead(notification.id)}
                >
                  Mark as read
                </Button>
              )}
            </div>
          ))}
          {!notifications || notifications.length === 0 && (
            <div className="text-center text-muted-foreground py-8">
              <NotificationsIcon className="h-8 w-8 mx-auto mb-2" />
              <p>No notifications</p>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
};
