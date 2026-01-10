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
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  useActivities,
  useActivitiesByType,
  getActivityIcon,
  getActivityColor,
  formatActivityDescription,
  type ActivityWithDetails,
} from "@/hooks/useActivityFeed";
import { formatDistanceToNow } from "date-fns";
import { useTranslation } from "react-i18next";

const activityTypes = [
  { value: "all", label: "All Activities" },
  { value: "student_enrolled", label: "Student Enrolled" },
  { value: "grades_recorded", label: "Grades Recorded" },
  { value: "payment_received", label: "Payment Received" },
  { value: "attendance_marked", label: "Attendance Marked" },
  { value: "staff_added", label: "Staff Added" },
];

export default function ActivityFeed() {
  const { t } = useTranslation('pages');
  const [activityType, setActivityType] = useState("all");
  const [limit, setLimit] = useState(50);

  const { data: allActivities, isLoading: allActivitiesLoading, error: allActivitiesError } = useActivities(limit);
  const { data: filteredActivities, isLoading: filteredLoading, error: filteredError } = useActivitiesByType(
    activityType,
    limit
  );

  const activities = activityType === "all" ? allActivities : filteredActivities;
  const isLoading = activityType === "all" ? allLoading : filteredLoading;
  const currentError = activityType === "all" ? error : filteredError;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <CircularProgress className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }


  // Error state
  if (currentError) {
    return (
      <ErrorState
        error={currentError}
        title="Failed to load"
        message="Please try again or contact support."
      />
    );
  }
  return (
    <div className="space-y-6">
      <PageHeader
        title="Activity Feed"
        description="Monitor system-wide activities and actions"
      />

      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <FilterListIcon className="h-4 w-4" />
            Filters
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-4">
            <div className="w-[200px]">
              <Select value={activityType} onValueChange={setActivityType}>
                <SelectTrigger>
                  <SelectValue placeholder="Filter by type" />
                </SelectTrigger>
                <SelectContent>
                  {activityTypes.map((type) => (
                    <SelectItem key={type.value} value={type.value}>
                      {type.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="w-[120px]">
              <Select value={limit.toString()} onValueChange={(v) => setLimit(parseInt(v))}>
                <SelectTrigger>
                  <SelectValue placeholder="Limit" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="25">25 items</SelectItem>
                  <SelectItem value="50">50 items</SelectItem>
                  <SelectItem value="100">100 items</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Activity List */}
      <Card>
        <CardHeader>
          <CardTitle>Recent Activities</CardTitle>
          <CardDescription>
            {activities?.length || 0} activities found
          </CardDescription>
        </CardHeader>
        <CardContent>
          {activities && activities.length > 0 ? (
            <div className="space-y-4">
              {activities.map((activity: ActivityWithDetails) => (
                <div
                  key={activity.id}
                  className="flex items-start gap-4 p-4 rounded-lg border bg-card hover:bg-muted/50 transition-colors"
                >
                  <div className="text-2xl">{getActivityIcon(activity.type)}</div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className={`font-medium ${getActivityColor(activity.type)}`}>
                        {activity.action.replace(/_/g, " ")}
                      </span>
                      <Badge variant="outline" className="text-xs">
                        {activity.entity_type}
                      </Badge>
                    </div>
                    <p className="text-sm text-muted-foreground mt-1">
                      {activity.metadata?.description ||
                        formatActivityDescription(activity)}
                    </p>
                    {activity.profiles?.full_name && (
                      <p className="text-xs text-muted-foreground mt-1">
                        by {activity.profiles.full_name}
                      </p>
                    )}
                  </div>
                  <div className="text-xs text-muted-foreground whitespace-nowrap">
                    {activity.created_at
                      ? formatDistanceToNow(new Date(activity.created_at), {
                          addSuffix: true,
                        })
                      : "-"}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-12 text-muted-foreground">
              <HistoryIcon className="h-12 w-12 mx-auto mb-4 opacity-20" />
              <p>No activities found</p>
              <p className="text-sm mt-2">
                System activities will appear here as they occur
              </p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
