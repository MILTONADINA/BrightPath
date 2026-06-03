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
}

export function BillingNotifications({ notifications: _notifications = [] }: BillingNotificationsProps) {
  const mockNotifications = [
    {
      id: "1",
      type: "overdue",
      title: "3 invoices are overdue",
      message: "Immediate action required for overdue invoices",
      timestamp: new Date(),
      priority: "high",
    },
    {
      id: "2",
      type: "upcoming",
      title: "Upcoming invoice generation",
      message: "5 invoices will be generated tomorrow",
      timestamp: new Date(),
      priority: "medium",
    },
    {
      id: "3",
      type: "payment",
      title: "Payment received",
      message: "KES 15,000 received from Tenant A",
      timestamp: new Date(),
      priority: "low",
    },
  ];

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
          <Button variant="outline" size="sm">
            <MailIcon sx={{ mr: 1, height: 16, width: 16 }} />
            Email All
          </Button>
        </Box>
      </CardHeader>
      <CardContent>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {mockNotifications.map((notification) => (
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
              <Button variant="ghost" size="sm">
                View
              </Button>
            </Box>
          ))}
        </Box>
      </CardContent>
    </Card>
  );
}
