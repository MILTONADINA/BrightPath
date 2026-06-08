import React, { useState } from "react";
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
import { Box } from "@mui/material";

export const ActivityFeed = React.memo(function ActivityFeed() {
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
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: { sm: 1.5 }, flexWrap: 'wrap' }}>
          <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: { sm: 1 }, fontSize: { sm: '1.125rem' } }}>
            <TimelineIcon sx={{ height: { sm: 20 }, width: { sm: 20 } }} />
            Recent Activity
          </CardTitle>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: { sm: 1 } }}>
            <Select value={filter} onValueChange={setFilter}>
              <SelectTrigger sx={{ width: { sm: '180px' }, height: { sm: 40 }, minHeight: { sm: '40px' } }}>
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
              aria-label="Refresh"
              sx={{ height: { sm: 40 }, width: { sm: 40 }, minHeight: { sm: '40px' }, minWidth: { sm: '40px' } }}
            >
              <RefreshIcon sx={{ height: { xs: 24, sm: 16 }, width: { xs: 24, sm: 16 }, animation: isLoading ? 'spin 1s linear infinite' : 'none' }} />
            </Button>
          </Box>
        </Box>
      </CardHeader>
      <CardContent sx={{ pt: { sm: 3 } }}>
        <ScrollArea sx={{ height: { sm: '400px' } }}>
          {isLoading ? (
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: { sm: 128 } }}>
              <Box sx={{ animation: 'spin 1s linear infinite', borderRadius: '50%', height: { sm: 32 }, width: { sm: 32 }, borderBottom: '2px solid', borderColor: 'primary.main' }}></Box>
            </Box>
          ) : filteredActivities.length === 0 ? (
            <Box sx={{ textAlign: 'center', py: { sm: 4 } }}>
              <TimelineIcon sx={{ height: { sm: 48 }, width: { sm: 48 }, color: 'text.secondary', mx: 'auto', mb: 2 }} />
              <Box component="p" sx={{ fontSize: { sm: '0.875rem' }, color: 'text.secondary' }}>No recent activity</Box>
            </Box>
          ) : (
            <Box sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 2 } }}>
              {filteredActivities.map((activity, index) => (
                <div key={activity.id}>
                  <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: { sm: 1.5 } }}>
                    <Box sx={{ flexShrink: 0 }}>
                      <Avatar sx={{ height: { sm: 32 }, width: { sm: 32 } }}>
                        <AvatarImage src={activity.profiles?.avatar_url || ""} />
                        <AvatarFallback sx={{ fontSize: { sm: '0.75rem' } }}>
                          {getInitials(activity.profiles?.full_name || "N/A")}
                        </AvatarFallback>
                      </Avatar>
                    </Box>
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: { sm: 1 }, mb: { sm: 0.5 }, flexWrap: 'wrap' }}>
                        <Box component="span" sx={{ fontSize: { sm: '1.125rem' } }}>
                          {getActivityIcon(activity.type)}
                        </Box>
                        <Box component="span" sx={{ fontSize: { xs: '1rem', sm: '0.875rem' }, fontWeight: 500, color: getActivityColor(activity.type) }}>
                          {activity.type.replace(/_/g, " ").replace(/\b\w/g, l => l.toUpperCase())}
                        </Box>
                        <Badge variant="outline" sx={{ fontSize: { sm: '0.75rem' }, px: { sm: 1 }, py: { sm: 0.25 } }}>
                          {formatDistanceToNow(new Date(activity.created_at), { addSuffix: true })}
                        </Badge>
                      </Box>
                      <Box component="p" sx={{ fontSize: { sm: '0.875rem' }, color: 'text.secondary', lineHeight: 1.625 }}>
                        {formatActivityDescription(activity)}
                      </Box>
                      {activity.metadata && (
                        <Box sx={{ mt: { sm: 1 }, fontSize: { sm: '0.75rem' }, color: 'text.secondary' }}>
                          {Object.entries(activity.metadata).map(([key, value]) => {
                            // Safely display user-generated content (React automatically escapes)
                            const displayKey = key || "key";
                            const displayValue = value !== null && value !== undefined ? String(value) : "N/A";
                            return (
                              <Box component="span" key={key} sx={{ mr: { sm: 2 } }}>
                                <strong>{displayKey}</strong>: {displayValue}
                              </Box>
                            );
                          })}
                        </Box>
                      )}
                    </Box>
                  </Box>
                  {index < filteredActivities.length - 1 && (
                    <Separator sx={{ mt: { sm: 2 } }} />
                  )}
                </div>
              ))}
            </Box>
          )}
        </ScrollArea>
      </CardContent>
    </Card>
  );
});
