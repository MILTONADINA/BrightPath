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
        return <WarningIcon className="h-4 w-4 text-red-600" />;
      case "upcoming":
        return <InfoIcon className="h-4 w-4 text-blue-600" />;
      case "payment":
        return <CheckCircleIcon className="h-4 w-4 text-green-600" />;
      default:
        return <NotificationsIcon className="h-4 w-4" />;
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
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>Billing Notifications</CardTitle>
            <CardDescription>
              Important alerts and updates
            </CardDescription>
          </div>
          <Button variant="outline" size="sm">
            <MailIcon className="mr-2 h-4 w-4" />
            Email All
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {mockNotifications.map((notification) => (
            <div
              key={notification.id}
              className="flex gap-3 p-4 border rounded-lg hover:bg-muted/50 transition-colors"
            >
              <div className="mt-1">{getIcon(notification.type)}</div>
              <div className="flex-1 space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="font-medium">{notification.title}</h4>
                  {getPriorityBadge(notification.priority)}
                </div>
                <p className="text-sm text-muted-foreground">
                  {notification.message}
                </p>
                <p className="text-xs text-muted-foreground">
                  {format(notification.timestamp, "MMM d, h:mm a")}
                </p>
              </div>
              <Button variant="ghost" size="sm">
                View
              </Button>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
