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
import Box from "@mui/material/Box";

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
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <Skeleton sx={{ height: 32, width: 256 }} />
        <Skeleton sx={{ height: 256 }} />
      </Box>
    );
  }

  if (!timetableSlots || timetableSlots.length === 0) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <PageHeader
          title="My Timetable"
          description="Your day and week schedule with room assignments"
        />
        <Alert>
          <ErrorIcon sx={{ height: 16, width: 16 }} />
          <AlertDescription>
            No timetable assigned. Your schedule will appear here once it's configured by the administrator.
          </AlertDescription>
        </Alert>
      </Box>
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader
        title="My Timetable"
        description={`Your schedule - ${format(today, "EEEE, MMMM d, yyyy")}`}
      />

      {/* Weekly Summary */}
      <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
              Total Classes/Week
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{weeklyStats.totalClasses}</Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
              Classes Taught
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{weeklyStats.uniqueClasses}</Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
              Courses Taught
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{weeklyStats.uniqueCourses}</Box>
          </CardContent>
        </Card>
      </Box>

      {/* Current/Next Class Banner */}
      <Box sx={{ gridTemplateColumns: { md: 'repeat(2, 1fr)' } ,  display: 'grid', gap: 2 }}>
        {currentPeriod && (
          <Card className="border-2 bg-primary/5" sx={{ borderColor: 'primary.main' }}>
            <CardHeader sx={{ pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, display: 'flex', alignItems: 'center', gap: 1 }}>
                <AccessTimeIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
                Teaching Now
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Box component="p" sx={{ fontSize: '1.125rem', fontWeight: 600 }}>{currentPeriod.courses?.name || "Class"}</Box>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{currentPeriod.class_sections?.name}</Box>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mt: 1, fontSize: '0.875rem', color: 'text.secondary' }}>
                <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                  <AccessTimeIcon sx={{ height: 12, width: 12 }} />
                  {currentPeriod.start_time} - {currentPeriod.end_time}
                </Box>
                {currentPeriod.room_number && (
                  <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                    <PlaceIcon sx={{ height: 12, width: 12 }} />
                    Room {currentPeriod.room_number}
                  </Box>
                )}
              </Box>
            </CardContent>
          </Card>
        )}

        {nextPeriod && (
          <Card>
            <CardHeader sx={{ pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, display: 'flex', alignItems: 'center', gap: 1 }}>
                <AccessTimeIcon sx={{ height: 16, width: 16 }} />
                Next Class
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Box component="p" sx={{ fontSize: '1.125rem', fontWeight: 600 }}>{nextPeriod.courses?.name || "Class"}</Box>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{nextPeriod.class_sections?.name}</Box>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mt: 1, fontSize: '0.875rem', color: 'text.secondary' }}>
                <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                  <AccessTimeIcon sx={{ height: 12, width: 12 }} />
                  {nextPeriod.start_time} - {nextPeriod.end_time}
                </Box>
                {nextPeriod.room_number && (
                  <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                    <PlaceIcon sx={{ height: 12, width: 12 }} />
                    Room {nextPeriod.room_number}
                  </Box>
                )}
              </Box>
            </CardContent>
          </Card>
        )}
      </Box>

      {/* Weekly Schedule */}
      <Card>
        <CardHeader>
          <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <CalendarTodayIcon sx={{ height: 20, width: 20 }} />
            Weekly Schedule
          </CardTitle>
          <CardDescription>Your teaching schedule and room assignments</CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs value={String(selectedDay)} onValueChange={(v) => setSelectedDay(Number(v))}>
            <TabsList sx={{ display: 'grid', gridTemplateColumns: { md: 'repeat(7, 1fr)' }, mb: 3 }}>
              {DAYS_OF_WEEK.map((day) => (
                <TabsTrigger
                  key={day.value}
                  value={String(day.value)}
                >
                  <Box component="span" sx={{ display: { md: 'inline' } }}>{day.label}</Box>
                  <Box component="span" sx={{ display: { md: 'none' } }}>{day.short}</Box>
                  {slotsByDay[day.value] && slotsByDay[day.value].length > 0 && (
                    <Badge variant="secondary" sx={{ ml: 0.5, fontSize: '0.75rem' }}>
                      {slotsByDay[day.value].length}
                    </Badge>
                  )}
                </TabsTrigger>
              ))}
            </TabsList>

            {DAYS_OF_WEEK.map((day) => (
              <TabsContent key={day.value} value={String(day.value)} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                {slotsByDay[day.value] && slotsByDay[day.value].length > 0 ? (
                  slotsByDay[day.value].map((slot) => {
                    const isCurrentSlot =
                      day.value === currentDayOfWeek &&
                      currentPeriod?.id === slot.id;

                    return (
                      <div
                        key={slot.id}
                      >
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                          <Box sx={{  fontFamily: 'monospace' ,  fontSize: '0.875rem', bgcolor: 'action.hover', px: 1.5, py: 1, borderRadius: 1, minWidth: '110px', textAlign: 'center'  }}>
                            {slot.start_time} - {slot.end_time}
                          </Box>
                          <div>
                            <Box component="p" sx={{ fontWeight: 600, display: 'flex', alignItems: 'center', gap: 1 }}>
                              <MenuBookIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
                              {slot.courses?.name || "Class"}
                              {slot.courses?.code && (
                                <Badge variant="outline" sx={{ fontSize: '0.75rem' }}>
                                  {slot.courses.code}
                                </Badge>
                              )}
                            </Box>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mt: 0.5, fontSize: '0.875rem', color: 'text.secondary' }}>
                              <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                                <PeopleIcon sx={{ height: 12, width: 12 }} />
                                {slot.class_sections?.name || "Class"}
                              </Box>
                              {slot.room_number && (
                                <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                                  <PlaceIcon sx={{ height: 12, width: 12 }} />
                                  Room {slot.room_number}
                                </Box>
                              )}
                            </Box>
                          </div>
                        </Box>
                        {isCurrentSlot && (
                          <Badge variant="default">Current</Badge>
                        )}
                      </div>
                    );
                  })
                ) : (
                  <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                    <CalendarTodayIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.5 }} />
                    <p>No classes scheduled for {day.label}</p>
                  </Box>
                )}
              </TabsContent>
            ))}
          </Tabs>
        </CardContent>
      </Card>
    </Box>
  );
};

export default TeacherTimetable;
