/**
 * Student Timetable Page
 * View day and week schedule
 */

import { useState, useMemo } from "react";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import ErrorIcon from "@mui/icons-material/Error";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PageHeader } from "@/components/shared/PageHeader";
import { ErrorState } from "@/components/shared/ErrorState";
import { useAuth } from "@/contexts/AuthContext";
import { useStudentTimetable } from "@/hooks/useTimetable";
import { dayNameToNumber } from "@/lib/api/timetable";
import { studentPortalService } from "@/lib/api/student-portal";
import Box from "@mui/material/Box";
import { ClassBanner, SlotRow } from "./TimetableSlotCard";
import type { TimetableSlot } from "./TimetableSlotCard";
import { useTenantTimetableClock } from "@/hooks/useTenantTimetableClock";

const DAYS_OF_WEEK = [
  { value: 1, label: "Monday", short: "Mon" },
  { value: 2, label: "Tuesday", short: "Tue" },
  { value: 3, label: "Wednesday", short: "Wed" },
  { value: 4, label: "Thursday", short: "Thu" },
  { value: 5, label: "Friday", short: "Fri" },
  { value: 6, label: "Saturday", short: "Sat" },
  { value: 7, label: "Sunday", short: "Sun" },
];

// start_time/end_time are Prisma @db.Time(6) columns; they arrive as ISO
// datetimes (e.g. '1970-01-01T08:00:00.000Z'), so split(':').map(Number) yields
// NaN and displays render the raw ISO. Extract the leading HH:mm once.
const fmtTime = (t?: string) => {
  const m = /(\d{2}):(\d{2})/.exec(t ?? "");
  return m ? `${m[1]}:${m[2]}` : t ?? "";
};

const StudentTimetable = () => {
  const { profile } = useAuth();
  const tenantClock = useTenantTimetableClock();
  const [selectedDay, setSelectedDay] = useState<number | null>(null);

  const {
    data: studentData,
    isLoading: studentLoading,
    error: profileError,
    refetch: refetchProfile,
  } = useQuery({
    queryKey: ["student-for-timetable", profile?.id],
    queryFn: async () => {
      if (!profile?.id) return null;
      return studentPortalService.getStudentWithEnrollments(profile.id);
    },
    enabled: !!profile?.id,
  });

  const {
    data: timetableSlots,
    isLoading: timetableLoading,
    error: timetableError,
    refetch: refetchTimetable,
  } = useStudentTimetable(studentData?.id || "");

  const currentDayOfWeek = tenantClock.weekday;
  const currentTime = tenantClock.minuteOfDay;

  const slotsByDay = useMemo(() => {
    if (!timetableSlots) return {};
    const grouped: Record<number, TimetableSlot[]> = {};
    timetableSlots.forEach((slot: TimetableSlot) => {
      // Backend returns day_of_week as a lowercase day-NAME; the tabs/lookups
      // are keyed by numeric weekday, so normalise before grouping. Also
      // normalise the @db.Time values to 'HH:mm' so sorting, current/next
      // detection, and SlotRow/ClassBanner all see real clock times.
      const day = dayNameToNumber(slot.day_of_week);
      if (!grouped[day]) grouped[day] = [];
      grouped[day].push({ ...slot, start_time: fmtTime(slot.start_time), end_time: fmtTime(slot.end_time) });
    });
    Object.keys(grouped).forEach((day) => {
      grouped[Number(day)].sort((a, b) => {
        const [aHour, aMin] = a.start_time.split(":").map(Number);
        const [bHour, bMin] = b.start_time.split(":").map(Number);
        return aHour * 60 + aMin - (bHour * 60 + bMin);
      });
    });
    return grouped;
  }, [timetableSlots]);

  const currentPeriod = useMemo(() => {
    const todaySlots = slotsByDay[currentDayOfWeek] || [];
    return todaySlots.find((slot) => {
      const [startHour, startMin] = slot.start_time.split(":").map(Number);
      const [endHour, endMin] = slot.end_time.split(":").map(Number);
      return currentTime >= startHour * 60 + startMin && currentTime <= endHour * 60 + endMin;
    });
  }, [slotsByDay, currentDayOfWeek, currentTime]);

  const nextPeriod = useMemo(() => {
    const todaySlots = slotsByDay[currentDayOfWeek] || [];
    return todaySlots.find((slot) => {
      const [startHour, startMin] = slot.start_time.split(":").map(Number);
      return currentTime < startHour * 60 + startMin;
    });
  }, [slotsByDay, currentDayOfWeek, currentTime]);

  const isLoading = studentLoading || timetableLoading;
  const className = studentData?.student_enrollments?.[0]?.class_sections?.name;

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <Skeleton sx={{ height: 32, width: 256 }} />
        <Skeleton sx={{ height: 256 }} />
      </Box>
    );
  }

  const readError = profileError || timetableError;
  // INV-TRUTH-001: a failed profile/timetable read is not a missing student or
  // a genuinely empty weekly schedule.
  if (readError) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <PageHeader title="My Timetable" description="Your day and week schedule" />
        <ErrorState
          error={readError}
          retry={() => void Promise.all([refetchProfile(), refetchTimetable()])}
        />
      </Box>
    );
  }

  if (!studentData) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <PageHeader title="My Timetable" description="Your day and week schedule" />
        <Alert>
          <ErrorIcon sx={{ height: 16, width: 16 }} />
          <AlertDescription>
            Student profile not found. Please contact your administrator.
          </AlertDescription>
        </Alert>
      </Box>
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader
        title="My Timetable"
        description={`Your schedule${className ? ` - ${className}` : ""}`}
      />

      <ClassBanner currentPeriod={currentPeriod} nextPeriod={nextPeriod} />

      {/* Timetable Tabs */}
      <Card>
        <CardHeader>
          <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <CalendarTodayIcon sx={{ height: 20, width: 20 }} />
            Weekly Schedule
          </CardTitle>
          <CardDescription>Classes, rooms, and teachers</CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs value={String(selectedDay ?? currentDayOfWeek)} onValueChange={(v) => setSelectedDay(Number(v))}>
            <TabsList sx={{ display: 'grid', gridTemplateColumns: { md: 'repeat(7, 1fr)' }, mb: 3 }}>
              {DAYS_OF_WEEK.map((day) => (
                <TabsTrigger key={day.value} value={String(day.value)}>
                  <Box component="span" sx={{ display: { md: 'inline' } }}>{day.label}</Box>
                  <Box component="span" sx={{ display: { md: 'none' } }}>{day.short}</Box>
                </TabsTrigger>
              ))}
            </TabsList>

            {DAYS_OF_WEEK.map((day) => (
              <TabsContent key={day.value} value={String(day.value)} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                {slotsByDay[day.value] && slotsByDay[day.value].length > 0 ? (
                  slotsByDay[day.value].map((slot) => (
                    <SlotRow
                      key={slot.id}
                      slot={slot}
                      isCurrent={day.value === currentDayOfWeek && currentPeriod?.id === slot.id}
                    />
                  ))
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

export default StudentTimetable;
