import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { useActivities } from "@/hooks/useActivityFeed";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDistanceToNow } from "date-fns";

export function RecentActivityCard() {
  const { data: activities, isLoading } = useActivities(10);

  if (isLoading) {
    return (
    <Card>
        <CardHeader>
          <CardTitle className="text-base sm:text-lg">Recent Activity</CardTitle>
          <CardDescription className="text-xs sm:text-sm">Latest actions in the system</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {[1, 2, 3, 4, 5].map((i) => (
              <Skeleton key={i} className="h-16 w-full" />
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  const hasActivities = activities && activities.length > 0;
  const activityCount = activities?.length || 0;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base sm:text-lg">Recent Activity</CardTitle>
        <CardDescription className="text-xs sm:text-sm">Latest actions in the system</CardDescription>
      </CardHeader>
      <CardContent>
        {!hasActivities ? (
          <p className="text-sm sm:text-sm text-muted-foreground text-center py-4 sm:py-6">
            No recent activity
          </p>
        ) : (
          <ScrollArea className={activityCount > 5 ? "h-[400px] sm:h-[400px]" : ""}>
            <div className="space-y-4 sm:space-y-4">
              {activities?.map((activity) => (
                <div
                  key={activity.id}
                  className="flex items-start gap-3 sm:gap-3 pb-3 sm:pb-3 border-b last:border-0"
                >
                  <div className="flex-1 space-y-1.5 sm:space-y-1 min-w-0">
                    <p className="text-base sm:text-sm font-medium leading-none">
                      {activity.metadata?.description || "Activity"}
                    </p>
                    <p className="text-sm sm:text-xs text-muted-foreground">
                      {activity.profiles?.full_name || "System"} •{" "}
                      {formatDistanceToNow(new Date(activity.created_at), {
                        addSuffix: true,
                      })}
                    </p>
                  </div>
                  <Badge variant="outline" className="text-xs sm:text-xs shrink-0">
                    {activity.entity_type}
                  </Badge>
                </div>
              ))}
            </div>
          </ScrollArea>
        )}
      </CardContent>
    </Card>
  );
}
