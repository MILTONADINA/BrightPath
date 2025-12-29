import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Bell, Mail, AlertTriangle, Info, CheckCircle, Loader2 } from "lucide-react";
import { format } from "date-fns";
import { BillingNotification } from "@/types/common";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

interface BillingNotificationData {
  id: string;
  type: string;
  title: string;
  message: string;
  timestamp: Date;
  priority: string;
}

interface BillingNotificationsProps {
  notifications?: BillingNotification[];
}

export function BillingNotifications({ notifications: _notifications = [] }: BillingNotificationsProps) {
  const { user } = useAuth();
  const tenantId = user?.user_metadata?.tenant_id;

  // Fetch real billing notifications from Supabase
  const { data: billingNotifications = [], isLoading, error } = useQuery({
    queryKey: ["billing-notifications", tenantId],
    queryFn: async () => {
      const notifications: BillingNotificationData[] = [];

      // Get overdue invoices count
      const { count: overdueCount } = await supabase
        .from("invoices")
        .select("id", { count: "exact", head: true })
        .eq("status", "overdue");

      if (overdueCount && overdueCount > 0) {
        notifications.push({
          id: "overdue",
          type: "overdue",
          title: `${overdueCount} invoice${overdueCount > 1 ? "s" : ""} overdue`,
          message: "Immediate action required for overdue invoices",
          timestamp: new Date(),
          priority: "high",
        });
      }

      // Get pending invoices
      const { count: pendingCount } = await supabase
        .from("invoices")
        .select("id", { count: "exact", head: true })
        .eq("status", "pending");

      if (pendingCount && pendingCount > 0) {
        notifications.push({
          id: "pending",
          type: "upcoming",
          title: `${pendingCount} pending invoice${pendingCount > 1 ? "s" : ""}`,
          message: "Invoices awaiting payment",
          timestamp: new Date(),
          priority: "medium",
        });
      }

      // Get recent payments
      const { data: recentPayments } = await supabase
        .from("payments")
        .select("amount, payment_date")
        .eq("status", "completed")
        .order("payment_date", { ascending: false })
        .limit(1);

      if (recentPayments && recentPayments.length > 0) {
        const payment = recentPayments[0];
        notifications.push({
          id: "payment",
          type: "payment",
          title: "Payment received",
          message: `KES ${Number(payment.amount).toLocaleString()} received`,
          timestamp: payment.payment_date ? new Date(payment.payment_date) : new Date(),
          priority: "low",
        });
      }

      return notifications;
    },
    enabled: true,
  });

  const getIcon = (type: string) => {
    switch (type) {
      case "overdue":
        return <AlertTriangle className="h-4 w-4 text-red-600" />;
      case "upcoming":
        return <Info className="h-4 w-4 text-blue-600" />;
      case "payment":
        return <CheckCircle className="h-4 w-4 text-green-600" />;
      default:
        return <Bell className="h-4 w-4" />;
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

  if (isLoading) {
    return (
      <Card>
        <CardContent className="py-8 flex justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Card>
        <CardContent className="py-8 text-center text-muted-foreground">
          <AlertTriangle className="mx-auto h-6 w-6 mb-2" />
          <p>Unable to load notifications</p>
        </CardContent>
      </Card>
    );
  }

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
            <Mail className="mr-2 h-4 w-4" />
            Email All
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {billingNotifications.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            No billing notifications
          </div>
        ) : (
          <div className="space-y-4">
            {billingNotifications.map((notification) => (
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
        )}
      </CardContent>
    </Card>
  );
}

