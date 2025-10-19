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
        <CardHeader>
          <CardTitle>Alerts & Notifications</CardTitle>
          <CardDescription>Recent system alerts</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {[1, 2].map((i) => (
              <Skeleton key={i} className="h-20 w-full" />
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="flex flex-col h-full">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex-1 min-w-0">
            <CardTitle className="text-lg sm:text-xl">Alerts & Notifications</CardTitle>
            <CardDescription className="text-sm sm:text-sm">Recent system alerts requiring attention</CardDescription>
          </div>
          {alertCount > 0 && (
            <Badge variant="destructive" className="shrink-0">
              {alertCount}
            </Badge>
          )}
        </div>
      </CardHeader>
      <CardContent className="flex-1 flex flex-col">
        {alertCount === 0 ? (
          <div className="flex flex-col items-center justify-center py-10 sm:py-12 space-y-3 sm:space-y-4">
            <div className="h-16 w-16 sm:h-20 sm:w-20 rounded-full bg-muted flex items-center justify-center">
              <Bell className="h-8 w-8 sm:h-10 sm:w-10 text-muted-foreground" />
            </div>
            <div className="text-center space-y-1 sm:space-y-1.5">
              <p className="text-base sm:text-lg font-medium">All clear!</p>
              <p className="text-sm sm:text-sm text-muted-foreground">No alerts at the moment</p>
            </div>
          </div>
        ) : (
          <>
            <div className={cn(
              "overflow-auto",
              getMaxHeight(),
              alertCount > 2 && "pr-2" // Add padding for scrollbar
            )}>
              <div className="space-y-2 sm:space-y-3">
                {alerts?.map((alert) => (
                  <div
                    key={alert.id}
                    onClick={() => handleAlertClick(alert.id)}
                    className="group flex items-start gap-3 sm:gap-3 p-3 sm:p-4 border rounded-lg hover:bg-muted/50 hover:border-primary/50 hover:shadow-md transition-all duration-300 cursor-pointer hover:-translate-y-0.5 min-h-[60px] sm:min-h-[auto] touch-manipulation"
                  >
                    <AlertCircle
                      className={cn(
                        "h-5 w-5 sm:h-5 sm:w-5 mt-0.5 shrink-0 transition-transform duration-300 group-hover:scale-110",
                        alert.severity === "high" && "text-destructive",
                        alert.severity === "medium" && "text-warning",
                        alert.severity === "low" && "text-blue-500"
                      )}
                    />
                    <div className="flex-1 space-y-1 min-w-0">
                      <Badge
                        variant={
                          alert.severity === "high"
                            ? "destructive"
                            : alert.severity === "medium"
                            ? "outline"
                            : "secondary"
                        }
                        className="text-xs sm:text-xs"
                      >
                        {alert.type.replace("_", " ").toUpperCase()}
                      </Badge>
                      <p className="text-sm sm:text-sm leading-relaxed break-words">
                        {alert.message}
                      </p>
                    </div>
                    <ChevronRight className="h-4 w-4 sm:h-4 sm:w-4 text-muted-foreground group-hover:text-primary group-hover:translate-x-1 transition-all shrink-0 mt-1" />
                  </div>
                ))}
              </div>
            </div>
            
            {alertCount > 0 && (
              <Button 
                variant="outline" 
                className="w-full mt-3 sm:mt-4 text-sm sm:text-sm min-h-[44px] sm:min-h-[40px] touch-manipulation"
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
