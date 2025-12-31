import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import ErrorIcon from "@mui/icons-material/Error";
import NotificationsIcon from "@mui/icons-material/Notifications";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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

  const handleAlertClick = () => {
    // Navigate to relevant page based on alert type
    // This can be expanded based on alert.type
    navigate("/analytics");
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader className="pb-5 sm:pb-4">
          <CardTitle className="text-3xl sm:text-2xl md:text-xl font-bold">Alerts & Notifications</CardTitle>
          <CardDescription className="text-xl sm:text-lg md:text-sm">Recent system alerts</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-6 sm:space-y-5 md:space-y-3">
            {[1, 2].map((i) => (
              <Skeleton key={i} className="h-32 sm:h-28 md:h-20 w-full" />
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="flex flex-col h-full">
      <CardHeader className="pb-5 sm:pb-4">
        <div className="flex items-center justify-between gap-5 sm:gap-4 md:gap-2">
          <div className="flex-1 min-w-0">
            <CardTitle className="text-3xl sm:text-2xl md:text-xl font-bold">Alerts & Notifications</CardTitle>
            <CardDescription className="text-xl sm:text-lg md:text-sm">Recent system alerts requiring attention</CardDescription>
          </div>
          {alertCount > 0 && (
            <Badge variant="destructive" className="shrink-0 text-lg sm:text-base md:text-xs px-4 sm:px-3 md:px-2 py-2 sm:py-1.5 md:py-0.5">
              {alertCount}
            </Badge>
          )}
        </div>
      </CardHeader>
      <CardContent className="flex-1 flex flex-col">
        {alertCount === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 sm:py-16 md:py-12 space-y-6 sm:space-y-5 md:space-y-4">
            <div className="h-28 w-28 sm:h-24 sm:w-24 md:h-20 md:w-20 rounded-full bg-muted flex items-center justify-center">
              <NotificationsIcon className="h-14 w-14 sm:h-12 sm:w-12 md:h-10 md:w-10 text-muted-foreground" />
            </div>
            <div className="text-center space-y-3 sm:space-y-2.5 md:space-y-1.5">
              <p className="text-2xl sm:text-xl md:text-lg font-medium">All clear!</p>
              <p className="text-xl sm:text-lg md:text-sm text-muted-foreground">No alerts at the moment</p>
            </div>
          </div>
        ) : (
          <>
            <div className={cn(
              "overflow-auto",
              getMaxHeight(),
              alertCount > 2 && "pr-3 sm:pr-2" // Add padding for scrollbar
            )}>
              <div className="space-y-5 sm:space-y-4 md:space-y-3">
                {alerts?.map((alert) => (
                  <div
                    key={alert.id}
                    onClick={() => handleAlertClick()}
                    className="group flex items-start gap-6 sm:gap-5 md:gap-3 p-6 sm:p-5 md:p-4 border rounded-lg hover:bg-muted/50 hover:border-primary/50 hover:shadow-md transition-all duration-300 cursor-pointer hover:-translate-y-0.5 min-h-[96px] sm:min-h-[88px] md:min-h-[auto] touch-manipulation"
                  >
                    <ErrorIcon
                      className={cn(
                        "h-9 w-9 sm:h-7 sm:w-7 md:h-5 md:w-5 mt-1 sm:mt-0.5 shrink-0 transition-transform duration-300 group-hover:scale-110",
                        alert.severity === "high" && "text-destructive",
                        alert.severity === "medium" && "text-warning",
                        alert.severity === "low" && "text-blue-500"
                      )}
                    />
                    <div className="flex-1 space-y-3 sm:space-y-2 md:space-y-1 min-w-0">
                      <Badge
                        variant={
                          alert.severity === "high"
                            ? "destructive"
                            : alert.severity === "medium"
                            ? "outline"
                            : "secondary"
                        }
                        className="text-base sm:text-sm md:text-xs px-4 sm:px-3 md:px-2 py-2 sm:py-1.5 md:py-0.5"
                      >
                        {alert.type.replace("_", " ").toUpperCase()}
                      </Badge>
                      <p className="text-xl sm:text-lg md:text-sm leading-relaxed break-words">
                        {alert.message}
                      </p>
                    </div>
                    <ChevronRightIcon className="h-8 w-8 sm:h-6 sm:w-6 md:h-4 md:w-4 text-muted-foreground group-hover:text-primary group-hover:translate-x-1 transition-all shrink-0 mt-1" />
                  </div>
                ))}
              </div>
            </div>
            
            {alertCount > 0 && (
              <Button 
                variant="outline" 
                className="w-full mt-6 sm:mt-5 md:mt-4 text-xl sm:text-lg md:text-sm min-h-[56px] sm:min-h-[52px] md:min-h-[40px] touch-manipulation"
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
