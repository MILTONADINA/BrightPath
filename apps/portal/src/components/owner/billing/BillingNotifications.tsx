import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import InfoIcon from "@mui/icons-material/Info";
import MailIcon from "@mui/icons-material/Mail";
import NotificationsIcon from "@mui/icons-material/Notifications";
import WarningIcon from "@mui/icons-material/Warning";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";
import { BillingNotification } from "@/types/common";
import { Box } from "@mui/material";

interface BillingNotificationsProps {
  notifications?: BillingNotification[];
  /** Triggered by the header "Email All" control; omit to hide the control. */
  onEmailAll?: () => void;
  /** Triggered by a per-row "View" control; omit to hide the control. */
  onView?: (notification: BillingNotification) => void;
}

export function BillingNotifications({ notifications = [], onEmailAll, onView }: BillingNotificationsProps) {
  const getIcon = (type: string) => {
    switch (type) {
      case "overdue":
        return <WarningIcon sx={{ height: 16, width: 16, color: 'error.main' }} />;
      case "upcoming":
        return <InfoIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />;
      case "payment":
        return <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />;
      default:
        return <NotificationsIcon sx={{ height: 16, width: 16 }} />;
    }
  };

  const getPriorityBadge = (priority: string) => {
    switch (priority) {
      case "high":
        return <Badge variant="destructive">High</Badge>;
      case "medium":
        return <Badge variant="secondary">Medium</Badge>;
      case "low":
        return <Badge variant="outline">Low</Badge>;
      default:
        return null;
    }
  };

  return (
    <Card>
      <CardHeader>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Box>
            <CardTitle>Billing Notifications</CardTitle>
            <CardDescription>
              Important alerts and updates
            </CardDescription>
          </Box>
          {onEmailAll && (
            <Button variant="outline" size="sm" onClick={onEmailAll}>
              <MailIcon sx={{ mr: 1, height: 16, width: 16 }} />
              Email All
            </Button>
          )}
        </Box>
      </CardHeader>
      <CardContent>
        {notifications.length === 0 ? (
          <Box sx={{ py: 6, textAlign: 'center', color: 'text.secondary' }}>
            <NotificationsIcon sx={{ height: 32, width: 32, mb: 1, opacity: 0.5 }} />
            <Box component="p" sx={{ fontSize: '0.875rem' }}>No notifications</Box>
            <Box component="p" sx={{ fontSize: '0.75rem' }}>You're all caught up on billing alerts.</Box>
          </Box>
        ) : (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {notifications.map((notification) => (
            <Box
              key={notification.id}
              sx={{ display: 'flex', gap: 1.5, p: 2, border: 1, borderColor: 'divider', borderRadius: 2, transition: 'color 150ms, background-color 150ms' }}
            >
              <Box sx={{ mt: 0.5 }}>{getIcon(notification.type)}</Box>
              <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <Box component="h4" sx={{ fontWeight: 500 }}>{notification.title}</Box>
                  {getPriorityBadge(notification.priority)}
                </Box>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                  {notification.message}
                </Box>
                <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                  {format(notification.timestamp, "MMM d, h:mm a")}
                </Box>
              </Box>
              {onView && (
                <Button variant="ghost" size="sm" onClick={() => onView(notification)}>
                  View
                </Button>
              )}
            </Box>
          ))}
        </Box>
        )}
      </CardContent>
    </Card>
  );
}
