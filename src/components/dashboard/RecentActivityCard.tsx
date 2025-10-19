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
        <CardHeader className="pb-5 sm:pb-4">
          <CardTitle className="text-3xl sm:text-2xl md:text-lg font-bold">Recent Activity</CardTitle>
          <CardDescription className="text-xl sm:text-lg md:text-sm">Latest actions in the system</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-6 sm:space-y-5 md:space-y-3">
            {[1, 2, 3, 4, 5].map((i) => (
              <Skeleton key={i} className="h-28 sm:h-24 md:h-16 w-full" />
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
      <CardHeader className="pb-5 sm:pb-4">
        <CardTitle className="text-3xl sm:text-2xl md:text-lg font-bold">Recent Activity</CardTitle>
        <CardDescription className="text-xl sm:text-lg md:text-sm">Latest actions in the system</CardDescription>
      </CardHeader>
      <CardContent>
        {!hasActivities ? (
          <p className="text-2xl sm:text-xl md:text-lg lg:text-sm text-muted-foreground text-center py-12 sm:py-10 md:py-8 lg:py-6">
            No recent activity
          </p>
        ) : (
          <ScrollArea className={activityCount > 5 ? "h-[600px] sm:h-[520px] md:h-[400px]" : ""}>
            <div className="space-y-7 sm:space-y-6 md:space-y-4">
              {activities?.map((activity) => (
                <div
                  key={activity.id}
                  className="flex items-start gap-6 sm:gap-5 md:gap-3 pb-6 sm:pb-5 md:pb-3 border-b last:border-0 min-h-[80px] sm:min-h-[72px] md:min-h-[64px] lg:min-h-[auto]"
                >
                  <div className="flex-1 space-y-3 sm:space-y-2.5 md:space-y-1 min-w-0">
                    <p className="text-xl sm:text-lg md:text-sm font-medium leading-relaxed">
                      {activity.metadata?.description || "Activity"}
                    </p>
                    <p className="text-lg sm:text-base md:text-xs text-muted-foreground">
                      {activity.profiles?.full_name || "System"} •{" "}
                      {formatDistanceToNow(new Date(activity.created_at), {
                        addSuffix: true,
                      })}
                    </p>
                  </div>
                  <Badge variant="outline" className="text-base sm:text-sm md:text-xs shrink-0 px-4 sm:px-3 md:px-2 py-2 sm:py-1.5 md:py-0.5">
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
