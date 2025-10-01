import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { AlertCircle, ChevronRight } from "lucide-react";
import { useRecentAlerts } from "@/hooks/useDashboardData";
import { Skeleton } from "@/components/ui/skeleton";

export function AlertsWidget() {
  const { data: alerts, isLoading } = useRecentAlerts();

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Alerts & Notifications</CardTitle>
          <CardDescription>Recent system alerts</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-16 w-full" />
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>Alerts & Notifications</CardTitle>
            <CardDescription>Recent system alerts requiring attention</CardDescription>
          </div>
          <Badge variant="destructive">{alerts?.length || 0}</Badge>
        </div>
      </CardHeader>
      <CardContent>
        <ScrollArea className="h-[300px]">
          {alerts?.length === 0 ? (
            <div className="text-center py-8">
              <p className="text-muted-foreground">No alerts at the moment</p>
            </div>
          ) : (
            <div className="space-y-3">
              {alerts?.map((alert) => (
                <div
                  key={alert.id}
                  className="flex items-start gap-3 p-3 border rounded-lg hover:bg-muted/50 transition-colors cursor-pointer"
                >
                  <AlertCircle
                    className={`h-5 w-5 mt-0.5 ${
                      alert.severity === "high"
                        ? "text-destructive"
                        : alert.severity === "medium"
                        ? "text-warning"
                        : "text-blue-500"
                    }`}
                  />
                  <div className="flex-1 space-y-1">
                    <div className="flex items-center gap-2">
                      <Badge
                        variant={
                          alert.severity === "high"
                            ? "destructive"
                            : alert.severity === "medium"
                            ? "outline"
                            : "secondary"
                        }
                        className="text-xs"
                      >
                        {alert.type.replace("_", " ").toUpperCase()}
                      </Badge>
                    </div>
                    <p className="text-sm">{alert.message}</p>
                  </div>
                  <ChevronRight className="h-4 w-4 text-muted-foreground" />
                </div>
              ))}
            </div>
          )}
        </ScrollArea>
        {alerts && alerts.length > 0 && (
          <Button variant="outline" className="w-full mt-4">
            View All Alerts
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
