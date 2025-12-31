import { useState } from "react";
import RefreshIcon from "@mui/icons-material/Refresh";
import TimelineIcon from "@mui/icons-material/Timeline";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { useActivities, getActivityIcon, getActivityColor, formatActivityDescription } from "@/hooks/useActivityFeed";
import { formatDistanceToNow } from "date-fns";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export function ActivityFeed() {
  const [filter, setFilter] = useState<string>("all");
  const { data: activities, isLoading, refetch } = useActivities(50);

  const filteredActivities = activities?.filter((activity) => {
    if (filter === "all") return true;
    return activity.type === filter;
  }) || [];

  const getInitials = (name: string) => {
    return name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
  };

  const activityTypes = [
    { value: "all", label: "All Activities" },
    { value: "student_enrolled", label: "Student Enrollments" },
    { value: "grades_recorded", label: "Grade Updates" },
    { value: "payment_received", label: "Payments" },
    { value: "attendance_marked", label: "Attendance" },
    { value: "timetable_slot_created", label: "Timetable" },
    { value: "staff_added", label: "Staff Updates" },
  ];

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between gap-3 sm:gap-3 flex-wrap">
          <CardTitle className="flex items-center gap-3 sm:gap-2 text-xl sm:text-lg">
            <TimelineIcon className="h-7 w-7 sm:h-5 sm:w-5" />
            Recent Activity
          </CardTitle>
          <div className="flex items-center gap-3 sm:gap-2">
            <Select value={filter} onValueChange={setFilter}>
              <SelectTrigger className="w-[220px] sm:w-[180px] h-11 sm:h-10 min-h-[44px] sm:min-h-[40px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {activityTypes.map((type) => (
                  <SelectItem key={type.value} value={type.value}>
                    {type.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              variant="outline"
              size="icon"
              onClick={() => refetch()}
              disabled={isLoading}
              className="h-11 w-11 sm:h-10 sm:w-10 min-h-[44px] sm:min-h-[40px] min-w-[44px] sm:min-w-[40px] touch-manipulation"
            >
              <RefreshIcon className={`h-6 w-6 sm:h-4 sm:w-4 ${isLoading ? "animate-spin" : ""}`} />
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="pt-6 sm:pt-6">
        <ScrollArea className="h-[450px] sm:h-[400px]">
          {isLoading ? (
            <div className="flex items-center justify-center h-32 sm:h-32">
              <div className="animate-spin rounded-full h-10 w-10 sm:h-8 sm:w-8 border-b-2 border-primary"></div>
            </div>
          ) : filteredActivities.length === 0 ? (
            <div className="text-center py-12 sm:py-8">
              <TimelineIcon className="h-16 w-16 sm:h-12 sm:w-12 text-muted-foreground mx-auto mb-4" />
              <p className="text-base sm:text-sm text-muted-foreground">No recent activity</p>
            </div>
          ) : (
            <div className="space-y-5 sm:space-y-4">
              {filteredActivities.map((activity, index) => (
                <div key={activity.id}>
                  <div className="flex items-start gap-4 sm:gap-3">
                    <div className="flex-shrink-0">
                      <Avatar className="h-12 w-12 sm:h-8 sm:w-8">
                        <AvatarImage src={activity.profiles?.avatar_url || ""} />
                        <AvatarFallback className="text-base sm:text-xs">
                          {getInitials(activity.profiles?.full_name || "N/A")}
                        </AvatarFallback>
                      </Avatar>
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 sm:gap-2 mb-2 sm:mb-1 flex-wrap">
                        <span className="text-2xl sm:text-lg">
                          {getActivityIcon(activity.type)}
                        </span>
                        <span className={`text-base sm:text-sm font-medium ${getActivityColor(activity.type)}`}>
                          {activity.type.replace(/_/g, " ").replace(/\b\w/g, l => l.toUpperCase())}
                        </span>
                        <Badge variant="outline" className="text-xs sm:text-xs px-2 sm:px-2 py-1 sm:py-0.5">
                          {formatDistanceToNow(new Date(activity.created_at), { addSuffix: true })}
                        </Badge>
                      </div>
                      <p className="text-base sm:text-sm text-muted-foreground leading-relaxed">
                        {formatActivityDescription(activity)}
                      </p>
                      {activity.metadata && (
                        <div className="mt-3 sm:mt-2 text-sm sm:text-xs text-muted-foreground">
                          {Object.entries(activity.metadata).map(([key, value]) => {
                            // Safely display user-generated content (React automatically escapes)
                            const displayKey = key || "key";
                            const displayValue = value !== null && value !== undefined ? String(value) : "N/A";
                            return (
                              <span key={key} className="mr-4 sm:mr-4">
                                <strong>{displayKey}</strong>: {displayValue}
                              </span>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                  {index < filteredActivities.length - 1 && (
                    <Separator className="mt-5 sm:mt-4" />
                  )}
                </div>
              ))}
            </div>
          )}
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
