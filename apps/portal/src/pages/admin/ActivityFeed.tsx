/**
 * Activity Feed
 * System-wide activity monitoring and tracking
 */

import { useState } from "react";
import { ErrorState } from "@/components/shared/ErrorState";
import HistoryIcon from "@mui/icons-material/History";
import FilterListIcon from "@mui/icons-material/FilterList";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useCursorPager } from "@/hooks/useCursorPager";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  useActivityPage,
  getActivityIcon,
  getActivityColor,
  formatActivityDescription,
  type ActivityWithDetails,
} from "@/hooks/useActivityFeed";
import { formatDistanceToNow } from "date-fns";

import Box from "@mui/material/Box";

export default function ActivityFeed() {

  const [activityType, setActivityType] = useState("");
  const [limit, setLimit] = useState(50);
  const pager = useCursorPager();

  const pageQuery = useActivityPage({ limit, after: pager.after, category: activityType });
  const page = pageQuery.data;
  const activities = page?.data;
  const isLoading = pageQuery.isLoading;
  const currentError = pageQuery.error;

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
        <CircularProgress size={32} sx={{ color: 'primary.main' }} />
      </Box>
    );
  }

  // Error state
  if (currentError) {
    return (
      <ErrorState
        error={currentError}
        title="Failed to load"
        message="Please try again or contact support."
        retry={() => void pageQuery.refetch()}
      />
    );
  }
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader
        title="Activity Feed"
        description="Monitor system-wide activities and actions"
      />

      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1, fontSize: '1rem' }}>
            <FilterListIcon sx={{ height: 16, width: 16 }} />
            Filters
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2 }}>
            <Box sx={{ width: '200px' }}>
              <Select
                value={activityType || "all"}
                onValueChange={(value) => {
                  setActivityType(value === "all" ? "" : value);
                  pager.reset();
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Filter by type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All activities</SelectItem>
                  {page?.meta.categories.map((type) => (
                    <SelectItem key={type.value} value={type.value}>
                      {type.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Box>
            <Box sx={{ width: '120px' }}>
              <Select
                value={limit.toString()}
                onValueChange={(value) => {
                  setLimit(parseInt(value, 10));
                  pager.reset();
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Limit" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="25">25 items</SelectItem>
                  <SelectItem value="50">50 items</SelectItem>
                  <SelectItem value="100">100 items</SelectItem>
                </SelectContent>
              </Select>
            </Box>
          </Box>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Recent Activities</CardTitle>
          <CardDescription>
            Showing {activities?.length || 0} matching activities
          </CardDescription>
        </CardHeader>
        <CardContent>
          {activities && activities.length > 0 ? (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              {activities.map((activity: ActivityWithDetails) => (
                <Box
                  key={activity.id} sx={{ transition: 'color 150ms, background-color 150ms', display: 'flex', alignItems: 'flex-start', gap: 2, p: 2, borderRadius: '8px', border: 1, borderColor: 'divider', bgcolor: 'background.paper', '&:hover': { bgcolor: 'action.hover' } }}>
                  <Box sx={{ fontSize: '1.5rem' }}>{getActivityIcon(activity.type)}</Box>
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <span className={`font-medium ${getActivityColor(activity.type)}`}>
                        {activity.action.replace(/_/g, " ")}
                      </span>
                      <Badge variant="outline" sx={{ fontSize: '0.75rem' }}>
                        {activity.entity_type}
                      </Badge>
                    </Box>
                    <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mt: 0.5 }}>
                      {activity.metadata?.description ||
                        formatActivityDescription(activity)}
                    </Box>
                    {activity.profiles?.full_name && (
                      <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
                        by {activity.profiles.full_name}
                      </Box>
                    )}
                  </Box>
                  <Box sx={{ fontSize: '0.75rem', color: 'text.secondary', whiteSpace: 'nowrap' }}>
                    {activity.created_at
                      ? formatDistanceToNow(new Date(activity.created_at), {
                          addSuffix: true,
                        })
                      : "-"}
                  </Box>
                </Box>
              ))}
            </Box>
          ) : (
            <Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>
              <HistoryIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} />
              <p>No activities found</p>
              <Box component="p" sx={{ fontSize: '0.875rem', mt: 1 }}>
                System activities will appear here as they occur
              </Box>
            </Box>
          )}
        </CardContent>
        <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1, p: 2 }}>
          <Button
            variant="outline"
            disabled={!pager.canGoBack}
            onClick={pager.previous}
          >
            Previous
          </Button>
          <Button
            variant="outline"
            disabled={!page?.meta.hasMore}
            onClick={() => pager.next(page?.meta.nextCursor ?? null)}
          >
            Next
          </Button>
        </Box>
      </Card>
    </Box>
  );
}
