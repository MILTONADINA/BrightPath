import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { AlertTriangle, TrendingUp, Zap } from "lucide-react";

export function UsageAlertsCard({ organizationId: _organizationId }: { organizationId: string }) {
  // Mock alerts - would come from actual monitoring
  const alerts = [
    {
      type: "warning",
      title: "Storage Approaching Limit",
      message: "You've used 80% of your storage allocation. Consider upgrading or archiving old data.",
      action: "Upgrade Plan",
    },
    {
      type: "info",
      title: "High Transaction Volume",
      message: "Your monthly transactions are trending 20% higher than last month.",
      action: "View Details",
    },
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle>Usage Alerts</CardTitle>
        <CardDescription>Important notifications about your usage</CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        {alerts.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            No alerts at this time
          </div>
        ) : (
          alerts.map((alert, index) => (
            <Alert key={index} variant={alert.type === "warning" ? "destructive" : "default"}>
              <div className="flex items-start gap-4">
                {alert.type === "warning" ? (
                  <AlertTriangle className="h-5 w-5" />
                ) : (
                  <TrendingUp className="h-5 w-5" />
                )}
                <div className="flex-1 space-y-2">
                  <AlertTitle>{alert.title}</AlertTitle>
                  <AlertDescription>{alert.message}</AlertDescription>
                  <Button size="sm" variant="outline" className="mt-2">
                    <Zap className="mr-2 h-4 w-4" />
                    {alert.action}
                  </Button>
                </div>
              </div>
            </Alert>
          ))
        )}
      </CardContent>
    </Card>
  );
}
