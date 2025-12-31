/**
 * Teacher Timetable Page
 * View day and week schedule with room assignments
 */

import { useState, useMemo } from "react";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import ErrorIcon from "@mui/icons-material/Error";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import PeopleIcon from "@mui/icons-material/People";
import PlaceIcon from "@mui/icons-material/Place";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PageHeader } from "@/components/shared/PageHeader";
import { useAuth } from "@/contexts/AuthContext";
import { useTeacherTimetable } from "@/hooks/useTimetable";
import { format } from "date-fns";
import { cn } from "@/lib/utils";

interface TimetableSlot {
  id: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  room_number?: string;
  courses?: {
    id: string;
    name: string;
    code: string;
  } | null;
  class_sections?: {
    id: string;
    name: string;
  } | null;
}

const DAYS_OF_WEEK = [
  { value: 1, label: "Monday", short: "Mon" },
  { value: 2, label: "Tuesday", short: "Tue" },
  { value: 3, label: "Wednesday", short: "Wed" },
  { value: 4, label: "Thursday", short: "Thu" },
  { value: 5, label: "Friday", short: "Fri" },
  { value: 6, label: "Saturday", short: "Sat" },
  { value: 7, label: "Sunday", short: "Sun" },
];

const TeacherTimetable = () => {
  const { user } = useAuth();
  const [selectedDay, setSelectedDay] = useState<number>(() => {
    const day = new Date().getDay();
    return day === 0 ? 7 : day;
  });

  // Get teacher's timetable
  const { data: timetableSlots, isLoading } = useTeacherTimetable(user?.id || "");

  // Get today's info
  const today = new Date();
  const currentDayOfWeek = today.getDay() === 0 ? 7 : today.getDay();
  const currentTime = today.getHours() * 60 + today.getMinutes();

  // Group slots by day
  const slotsByDay = useMemo(() => {
    if (!timetableSlots) return {};
    
    const grouped: Record<number, TimetableSlot[]> = {};
    
    timetableSlots.forEach((slot: TimetableSlot) => {
      const day = slot.day_of_week;
      if (!grouped[day]) {
        grouped[day] = [];
      }
      grouped[day].push(slot);
    });

    // Sort each day's slots by start time
    Object.keys(grouped).forEach((day) => {
      grouped[Number(day)].sort((a, b) => {
        const [aHour, aMin] = a.start_time.split(":").map(Number);
        const [bHour, bMin] = b.start_time.split(":").map(Number);
        return aHour * 60 + aMin - (bHour * 60 + bMin);
      });
    });

    return grouped;
  }, [timetableSlots]);

  // Get current period and next period
  const currentPeriod = useMemo(() => {
    const todaySlots = slotsByDay[currentDayOfWeek] || [];
    return todaySlots.find((slot) => {
      const [startHour, startMin] = slot.start_time.split(":").map(Number);
      const [endHour, endMin] = slot.end_time.split(":").map(Number);
      const startMinutes = startHour * 60 + startMin;
      const endMinutes = endHour * 60 + endMin;
      return currentTime >= startMinutes && currentTime <= endMinutes;
    });
  }, [slotsByDay, currentDayOfWeek, currentTime]);

  const nextPeriod = useMemo(() => {
    const todaySlots = slotsByDay[currentDayOfWeek] || [];
    return todaySlots.find((slot) => {
      const [startHour, startMin] = slot.start_time.split(":").map(Number);
      const startMinutes = startHour * 60 + startMin;
      return currentTime < startMinutes;
    });
  }, [slotsByDay, currentDayOfWeek, currentTime]);

  // Calculate weekly stats
  const weeklyStats = useMemo(() => {
    if (!timetableSlots) return { totalClasses: 0, uniqueClasses: 0, uniqueCourses: 0 };

    const uniqueClasses = new Set();
    const uniqueCourses = new Set();

    timetableSlots.forEach((slot: TimetableSlot) => {
      if (slot.class_sections?.id) uniqueClasses.add(slot.class_sections.id);
      if (slot.courses?.id) uniqueCourses.add(slot.courses.id);
    });

    return {
      totalClasses: timetableSlots.length,
      uniqueClasses: uniqueClasses.size,
      uniqueCourses: uniqueCourses.size,
    };
  }, [timetableSlots]);

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-64" />
      </div>
    );
  }

  if (!timetableSlots || timetableSlots.length === 0) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="My Timetable"
          description="Your day and week schedule with room assignments"
        />
        <Alert>
          <ErrorIcon className="h-4 w-4" />
          <AlertDescription>
            No timetable assigned. Your schedule will appear here once it's configured by the administrator.
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Timetable"
        description={`Your schedule - ${format(today, "EEEE, MMMM d, yyyy")}`}
      />

      {/* Weekly Summary */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Classes/Week
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{weeklyStats.totalClasses}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Classes Taught
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{weeklyStats.uniqueClasses}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Courses Taught
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{weeklyStats.uniqueCourses}</div>
          </CardContent>
        </Card>
      </div>

      {/* Current/Next Class Banner */}
      <div className="grid gap-4 md:grid-cols-2">
        {currentPeriod && (
          <Card className="border-2 border-primary bg-primary/5">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <AccessTimeIcon className="h-4 w-4 text-primary" />
                Teaching Now
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-lg font-semibold">{currentPeriod.courses?.name || "Class"}</p>
              <p className="text-sm text-muted-foreground">{currentPeriod.class_sections?.name}</p>
              <div className="flex items-center gap-4 mt-2 text-sm text-muted-foreground">
                <span className="flex items-center gap-1">
                  <AccessTimeIcon className="h-3 w-3" />
                  {currentPeriod.start_time} - {currentPeriod.end_time}
                </span>
                {currentPeriod.room_number && (
                  <span className="flex items-center gap-1">
                    <PlaceIcon className="h-3 w-3" />
                    Room {currentPeriod.room_number}
                  </span>
                )}
              </div>
            </CardContent>
          </Card>
        )}

        {nextPeriod && (
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <AccessTimeIcon className="h-4 w-4" />
                Next Class
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-lg font-semibold">{nextPeriod.courses?.name || "Class"}</p>
              <p className="text-sm text-muted-foreground">{nextPeriod.class_sections?.name}</p>
              <div className="flex items-center gap-4 mt-2 text-sm text-muted-foreground">
                <span className="flex items-center gap-1">
                  <AccessTimeIcon className="h-3 w-3" />
                  {nextPeriod.start_time} - {nextPeriod.end_time}
                </span>
                {nextPeriod.room_number && (
                  <span className="flex items-center gap-1">
                    <PlaceIcon className="h-3 w-3" />
                    Room {nextPeriod.room_number}
                  </span>
                )}
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Weekly Schedule */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CalendarTodayIcon className="h-5 w-5" />
            Weekly Schedule
          </CardTitle>
          <CardDescription>Your teaching schedule and room assignments</CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs value={String(selectedDay)} onValueChange={(v) => setSelectedDay(Number(v))}>
            <TabsList className="grid grid-cols-5 md:grid-cols-7 mb-6">
              {DAYS_OF_WEEK.map((day) => (
                <TabsTrigger
                  key={day.value}
                  value={String(day.value)}
                  className={cn(
                    day.value === currentDayOfWeek && "border-primary"
                  )}
                >
                  <span className="hidden md:inline">{day.label}</span>
                  <span className="md:hidden">{day.short}</span>
                  {slotsByDay[day.value] && slotsByDay[day.value].length > 0 && (
                    <Badge variant="secondary" className="ml-1 text-xs">
                      {slotsByDay[day.value].length}
                    </Badge>
                  )}
                </TabsTrigger>
              ))}
            </TabsList>

            {DAYS_OF_WEEK.map((day) => (
              <TabsContent key={day.value} value={String(day.value)} className="space-y-4">
                {slotsByDay[day.value] && slotsByDay[day.value].length > 0 ? (
                  slotsByDay[day.value].map((slot) => {
                    const isCurrentSlot =
                      day.value === currentDayOfWeek &&
                      currentPeriod?.id === slot.id;

                    return (
                      <div
                        key={slot.id}
                        className={cn(
                          "flex items-center justify-between p-4 border rounded-lg",
                          isCurrentSlot && "bg-primary/5 border-primary"
                        )}
                      >
                        <div className="flex items-center gap-4">
                          <div className="text-sm font-mono bg-muted px-3 py-2 rounded min-w-[110px] text-center">
                            {slot.start_time} - {slot.end_time}
                          </div>
                          <div>
                            <p className="font-semibold flex items-center gap-2">
                              <MenuBookIcon className="h-4 w-4 text-primary" />
                              {slot.courses?.name || "Class"}
                              {slot.courses?.code && (
                                <Badge variant="outline" className="text-xs">
                                  {slot.courses.code}
                                </Badge>
                              )}
                            </p>
                            <div className="flex items-center gap-4 mt-1 text-sm text-muted-foreground">
                              <span className="flex items-center gap-1">
                                <PeopleIcon className="h-3 w-3" />
                                {slot.class_sections?.name || "Class"}
                              </span>
                              {slot.room_number && (
                                <span className="flex items-center gap-1">
                                  <PlaceIcon className="h-3 w-3" />
                                  Room {slot.room_number}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                        {isCurrentSlot && (
                          <Badge variant="default">Current</Badge>
                        )}
                      </div>
                    );
                  })
                ) : (
                  <div className="text-center py-8 text-muted-foreground">
                    <CalendarTodayIcon className="h-12 w-12 mx-auto mb-4 opacity-50" />
                    <p>No classes scheduled for {day.label}</p>
                  </div>
                )}
              </TabsContent>
            ))}
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
};

export default TeacherTimetable;
