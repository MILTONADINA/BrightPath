import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { AlertCircle, ChevronRight, Bell } from "lucide-react";
import { useRecentAlerts } from "@/hooks/useDashboardData";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { useNavigate } from "react-router-dom";

export function AlertsWidget() {
  const { data: alerts, isLoading } = useRecentAlerts();
  const navigate = useNavigate();

  // Calculate dynamic height based on alert count
  const alertCount = alerts?.length || 0;
  const getMaxHeight = () => {
    if (alertCount === 0) return "auto";
    if (alertCount <= 2) return "auto"; // No scroll for 1-2 alerts
    if (alertCount <= 4) return "max-h-[280px] sm:max-h-[320px]"; // Medium height for 3-4 alerts
    return "max-h-[320px] sm:max-h-[400px] lg:max-h-[450px]"; // Full height for 5+ alerts
  };

  const handleAlertClick = (alertId: string) => {
    // Navigate to relevant page based on alert type
    // This can be expanded based on alert.type
    navigate("/analytics");
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader className="pb-4 sm:pb-4">
          <CardTitle className="text-2xl sm:text-xl font-bold">Alerts & Notifications</CardTitle>
          <CardDescription className="text-lg sm:text-sm">Recent system alerts</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-5 sm:space-y-3">
            {[1, 2].map((i) => (
              <Skeleton key={i} className="h-28 sm:h-20 w-full" />
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="flex flex-col h-full">
      <CardHeader className="pb-4 sm:pb-4">
        <div className="flex items-center justify-between gap-4 sm:gap-2">
          <div className="flex-1 min-w-0">
            <CardTitle className="text-2xl sm:text-xl font-bold">Alerts & Notifications</CardTitle>
            <CardDescription className="text-lg sm:text-sm">Recent system alerts requiring attention</CardDescription>
          </div>
          {alertCount > 0 && (
            <Badge variant="destructive" className="shrink-0 text-base sm:text-xs px-3 sm:px-2 py-1.5 sm:py-0.5">
              {alertCount}
            </Badge>
          )}
        </div>
      </CardHeader>
      <CardContent className="flex-1 flex flex-col">
        {alertCount === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 sm:py-12 space-y-5 sm:space-y-4">
            <div className="h-24 w-24 sm:h-20 sm:w-20 rounded-full bg-muted flex items-center justify-center">
              <Bell className="h-12 w-12 sm:h-10 sm:w-10 text-muted-foreground" />
            </div>
            <div className="text-center space-y-2.5 sm:space-y-1.5">
              <p className="text-xl sm:text-lg font-medium">All clear!</p>
              <p className="text-lg sm:text-sm text-muted-foreground">No alerts at the moment</p>
            </div>
          </div>
        ) : (
          <>
            <div className={cn(
              "overflow-auto",
              getMaxHeight(),
              alertCount > 2 && "pr-2" // Add padding for scrollbar
            )}>
              <div className="space-y-4 sm:space-y-3">
                {alerts?.map((alert) => (
                  <div
                    key={alert.id}
                    onClick={() => handleAlertClick(alert.id)}
                    className="group flex items-start gap-5 sm:gap-3 p-5 sm:p-4 border rounded-lg hover:bg-muted/50 hover:border-primary/50 hover:shadow-md transition-all duration-300 cursor-pointer hover:-translate-y-0.5 min-h-[80px] sm:min-h-[auto] touch-manipulation"
                  >
                    <AlertCircle
                      className={cn(
                        "h-7 w-7 sm:h-5 sm:w-5 mt-0.5 shrink-0 transition-transform duration-300 group-hover:scale-110",
                        alert.severity === "high" && "text-destructive",
                        alert.severity === "medium" && "text-warning",
                        alert.severity === "low" && "text-blue-500"
                      )}
                    />
                    <div className="flex-1 space-y-2 sm:space-y-1 min-w-0">
                      <Badge
                        variant={
                          alert.severity === "high"
                            ? "destructive"
                            : alert.severity === "medium"
                            ? "outline"
                            : "secondary"
                        }
                        className="text-sm sm:text-xs px-3 sm:px-2 py-1.5 sm:py-0.5"
                      >
                        {alert.type.replace("_", " ").toUpperCase()}
                      </Badge>
                      <p className="text-lg sm:text-sm leading-relaxed break-words">
                        {alert.message}
                      </p>
                    </div>
                    <ChevronRight className="h-6 w-6 sm:h-4 sm:w-4 text-muted-foreground group-hover:text-primary group-hover:translate-x-1 transition-all shrink-0 mt-1" />
                  </div>
                ))}
              </div>
            </div>
            
            {alertCount > 0 && (
              <Button 
                variant="outline" 
                className="w-full mt-5 sm:mt-4 text-lg sm:text-sm min-h-[52px] sm:min-h-[40px] touch-manipulation"
                onClick={() => navigate("/analytics")}
              >
                View All Alerts ({alertCount})
              </Button>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
