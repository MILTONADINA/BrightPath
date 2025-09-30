import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { useActivityFeed, getActivityIcon, getActivityColor, formatActivityDescription } from "@/hooks/useActivityFeed";
import { formatDistanceToNow } from "date-fns";
import { RefreshCw, Activity, Filter } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export function ActivityFeed() {
  const [filter, setFilter] = useState<string>("all");
  const { data: activities, isLoading, refetch } = useActivityFeed(50);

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
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <Activity className="h-5 w-5" />
            Recent Activity
          </CardTitle>
          <div className="flex items-center gap-2">
            <Select value={filter} onValueChange={setFilter}>
              <SelectTrigger className="w-[180px]">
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
            >
              <RefreshCw className={`h-4 w-4 ${isLoading ? "animate-spin" : ""}`} />
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <ScrollArea className="h-[400px]">
          {isLoading ? (
            <div className="flex items-center justify-center h-32">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
            </div>
          ) : filteredActivities.length === 0 ? (
            <div className="text-center py-8">
              <Activity className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <p className="text-muted-foreground">No recent activity</p>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredActivities.map((activity, index) => (
                <div key={activity.id}>
                  <div className="flex items-start gap-3">
                    <div className="flex-shrink-0">
                      <Avatar className="h-8 w-8">
                        <AvatarImage src={activity.profiles?.avatar_url || ""} />
                        <AvatarFallback className="text-xs">
                          {getInitials(activity.profiles?.full_name || "N/A")}
                        </AvatarFallback>
                      </Avatar>
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-lg">
                          {getActivityIcon(activity.type)}
                        </span>
                        <span className={`text-sm font-medium ${getActivityColor(activity.type)}`}>
                          {activity.type.replace(/_/g, " ").replace(/\b\w/g, l => l.toUpperCase())}
                        </span>
                        <Badge variant="outline" className="text-xs">
                          {formatDistanceToNow(new Date(activity.created_at), { addSuffix: true })}
                        </Badge>
                      </div>
                      <p className="text-sm text-muted-foreground">
                        {formatActivityDescription(activity)}
                      </p>
                      {activity.metadata && (
                        <div className="mt-2 text-xs text-muted-foreground">
                          {Object.entries(activity.metadata).map(([key, value]) => (
                            <span key={key} className="mr-4">
                              <strong>{key}:</strong> {String(value)}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                  {index < filteredActivities.length - 1 && (
                    <Separator className="mt-4" />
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
