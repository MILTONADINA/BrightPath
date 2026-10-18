import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { useActivities } from "@/hooks/useActivityFeed";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDistanceToNow } from "date-fns";
import { Box } from "@mui/material";
import { ErrorState } from "@/components/shared/ErrorState";

export function RecentActivityCard() {
  const { data: activities, isLoading, error, refetch } = useActivities(10);

  if (isLoading) {
    return (
    <Card>
        <CardHeader sx={{ pb: { sm: 2 } }}>
          <CardTitle sx={{ fontSize: { md: '1.125rem' }, fontWeight: 700 }}>Recent Activity</CardTitle>
          <CardDescription sx={{ fontSize: { md: '0.875rem' } }}>Latest actions in the system</CardDescription>
        </CardHeader>
        <CardContent>
          <Box sx={{ display: { md: 'flex' }, flexDirection: { md: 'column' }, gap: { md: 1.5 } }}>
            {[1, 2, 3, 4, 5].map((i) => (
              <Skeleton key={i} sx={{ height: { md: 64 }, width: '100%' }} />
            ))}
          </Box>
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Card>
        <CardHeader sx={{ pb: { sm: 2 } }}>
          <CardTitle sx={{ fontSize: { md: '1.125rem' }, fontWeight: 700 }}>Recent Activity</CardTitle>
          <CardDescription sx={{ fontSize: { md: '0.875rem' } }}>Latest actions in the system</CardDescription>
        </CardHeader>
        <CardContent>
          <ErrorState
            error={error}
            title="Recent activity unavailable"
            message="We couldn't verify the latest activity."
            retry={() => void refetch()}
          />
        </CardContent>
      </Card>
    );
  }

  const hasActivities = activities && activities.length > 0;
  const activityCount = activities?.length || 0;

  return (
    <Card>
      <CardHeader sx={{ pb: { sm: 2 } }}>
        <CardTitle sx={{ fontSize: { md: '1.125rem' }, fontWeight: 700 }}>Recent Activity</CardTitle>
        <CardDescription sx={{ fontSize: { md: '0.875rem' } }}>Latest actions in the system</CardDescription>
      </CardHeader>
      <CardContent>
        {!hasActivities ? (
          <Box component="p" sx={{ fontSize: { lg: '0.875rem' }, color: 'text.secondary', textAlign: 'center', py: { lg: 3 } }}>
            No recent activity
          </Box>
        ) : (
          <ScrollArea sx={activityCount > 5 ? { height: { xs: 600, sm: 520, md: 400 } } : {}}>
            <Box sx={{ display: { md: 'flex' }, flexDirection: { md: 'column' }, gap: { md: 2 } }}>
              {activities?.map((activity) => (
                <Box
                  key={activity.id}
                  sx={{ display: 'flex', alignItems: 'flex-start', gap: { md: 1.5 }, pb: { md: 1.5 }, borderBottom: 1, borderColor: 'divider', minHeight: { lg: 'auto' }, '&:last-child': { borderBottom: 0 } }}
                >
                  <Box sx={{ flex: 1, display: { md: 'flex' }, flexDirection: { md: 'column' }, gap: { md: 0.5 }, minWidth: 0 }}>
                    <Box component="p" sx={{ fontSize: { md: '0.875rem' }, fontWeight: 500, lineHeight: 1.625 }}>
                      {activity.metadata?.description || "Activity"}
                    </Box>
                    <Box component="p" sx={{ fontSize: { md: '0.75rem' }, color: 'text.secondary' }}>
                      {activity.profiles?.full_name || "System"} •{" "}
                      {formatDistanceToNow(new Date(activity.created_at), {
                        addSuffix: true,
                      })}
                    </Box>
                  </Box>
                  <Badge variant="outline" sx={{ fontSize: { md: '0.75rem' }, flexShrink: 0, px: { md: 1 }, py: { md: 0.25 } }}>
                    {activity.entity_type}
                  </Badge>
                </Box>
              ))}
            </Box>
          </ScrollArea>
        )}
      </CardContent>
    </Card>
  );
}
