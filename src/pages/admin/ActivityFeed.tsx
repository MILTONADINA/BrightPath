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
import Box from "@mui/material/Box";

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
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
        <CircularProgress sx={{ height: 32, width: 32, animation: 'spin 1s linear infinite', color: 'primary.main' }} />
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
            </Box>
            <Box sx={{ width: '120px' }}>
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
            </Box>
          </Box>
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
      </Card>
    </Box>
  );
}
