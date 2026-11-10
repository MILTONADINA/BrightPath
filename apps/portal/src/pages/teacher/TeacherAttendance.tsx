/**
 * Teacher Attendance Page
 * Shows today's classes and allows marking attendance
 * Matches specification: Class selector, date selector, offline-capable
 */

import { useEffect, useState } from "react";
import { onActivate } from "@/lib/a11y/activate";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import CalendarMonthIcon from "@mui/icons-material/CalendarMonth";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import HowToRegIcon from "@mui/icons-material/HowToReg";

import { useNavigate } from "react-router-dom";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/shared/PageHeader";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { useAuth } from "@/contexts/AuthContext";
import { useTeacherTimetable } from "@/hooks/useTimetable";
import { useAttendance, type AttendanceRecord } from "@/hooks/useAttendance";
import { useTenantConfig } from "@/hooks/useTenantConfig";
import { dbDateToLocalDate, formatDbDate } from "@/lib/db-calendar-date";
import { tenantToday } from "@/lib/date/tenant-day";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import Box from "@mui/material/Box";
import {  } from "@mui/material";

const TeacherAttendance = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { locale, isLoading: configLoading } = useTenantConfig();
  const [selectedDate, setSelectedDate] = useState("");
  const [selectedClassId, setSelectedClassId] = useState<string | null>(null);

  useEffect(() => {
    if (!configLoading && !selectedDate) {
      // INV-TIME-001: attendance_records.date is @db.Date. Seed it from the
      // tenant day only after the flat tenant timezone has loaded, never UTC.
      setSelectedDate(tenantToday(locale.timezone));
    }
  }, [configLoading, locale.timezone, selectedDate]);

  // Get teacher's timetable
  const { data: teacherTimetable, isLoading: timetableLoading } = useTeacherTimetable(user?.id || "");

  // Get current day of week (0 = Sunday, 1 = Monday, etc.)
  const selectedDateObj = dbDateToLocalDate(selectedDate);
  const localDay = selectedDateObj?.getDay();
  const dayOfWeek = localDay === 0 ? 7 : (localDay ?? -1);

  // Filter to selected date's schedule
  type TimetableSlot = {
    day_of_week: number;
    class_id: string;
    start_time: string;
    end_time: string;
    classes?: { name?: string } | null;
    subjects?: { name?: string } | null;
  };
  const daySlots = (teacherTimetable || []).filter((slot: TimetableSlot) => slot.day_of_week === dayOfWeek);

  // Get unique classes from timetable
  const uniqueClasses = Array.from(
    new Map(
      daySlots.map((slot: TimetableSlot) => [
        slot.class_id,
        {
          id: slot.class_id,
          name: slot.classes?.name,
          course: slot.subjects?.name,
          time: `${slot.start_time} - ${slot.end_time}`,
        },
      ])
    ).values()
  );

  // Get attendance sessions for selected date.
  //
  // This destructured `data`, which useAttendance does not return — its single
  // return is { attendanceRecords, pagination, isLoading, error, … }; the
  // `{ records, pagination }` shape belongs to the queryFn and is only ever
  // reachable as query.data. So `attendanceSessions` was permanently
  // undefined: every class on the page rendered as unmarked (the `isMarked`
  // border never appeared, even minutes after a register was submitted) and
  // Today's Summary never rendered at all.
  const { attendanceRecords: attendanceSessions } = useAttendance({
    date: selectedDate,
  });

  const isLoading = timetableLoading || configLoading || !selectedDate;

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh' }}>
        <LoadingSpinner />
      </Box>
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader
        title="Attendance"
        description="Mark and review attendance for your classes"
      />

      {/* Date and Class Selector */}
      <Card>
        <CardHeader>
          <CardTitle>Select Date and Class</CardTitle>
          <CardDescription>Choose the date and class to mark attendance</CardDescription>
        </CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ gridTemplateColumns: { md: 'repeat(2, 1fr)' } ,  display: 'grid', gap: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Box component="label" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Date</Box>
              <Input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                sx={{ minHeight: '44px' }}
              />
            </Box>
            {uniqueClasses.length > 0 && (
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Box component="label" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Class</Box>
                <Select value={selectedClassId || ""} onValueChange={setSelectedClassId}>
                  <SelectTrigger sx={{ minHeight: '44px' }}>
                    <SelectValue placeholder="Select a class" />
                  </SelectTrigger>
                  <SelectContent>
                    {uniqueClasses.map((classItem: { id: string; name?: string;[key: string]: unknown }) => (
                      <SelectItem key={classItem.id} value={classItem.id}>
                        {classItem.name} - {classItem.course}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Box>
            )}
          </Box>
          {selectedClassId && (
            <Button
              sx={{ width: '100%' }}
              onClick={() => { void navigate(`/attendance/mark/${selectedClassId}?date=${selectedDate}`); }}
            >
              <CheckCircleIcon sx={{ mr: 1, height: 16, width: 16 }} />
              Mark Attendance for Selected Class
            </Button>
          )}
        </CardContent>
      </Card>

      {/* Today's Classes */}
      <Card>
        <CardHeader>
          <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <CalendarTodayIcon sx={{ height: 20, width: 20 }} />
            Classes for {formatDbDate(selectedDate, "EEEE, MMMM d, yyyy")}
          </CardTitle>
          <CardDescription>
            {daySlots.length > 0
              ? `${daySlots.length} class${daySlots.length === 1 ? "" : "es"} scheduled`
              : "No classes scheduled for this date"}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {daySlots.length > 0 ? (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
              {uniqueClasses.map((classItem: { id: string; name?: string;[key: string]: unknown }) => {
                // The hook's own AttendanceRecord — no local re-declaration
                // and no cast, so a shape change on the hook is a compile
                // error here rather than a silently-unmarked class.
                const session = attendanceSessions.find(
                  (s: AttendanceRecord) => s.class_id === classItem.id,
                );
                const isMarked = !!session;

                return (
                  <Card
                    key={classItem.id}
                    sx={{
                      cursor: 'pointer',
                      transition: 'background-color .2s',
                      '&:hover': { bgcolor: 'action.hover' },
                      ...(isMarked && { borderColor: 'success.main' }),
                    }}
                    onClick={() => { void navigate(`/attendance/mark/${classItem.id}?date=${selectedDate}`); }} role="button" tabIndex={0} onKeyDown={onActivate(() => { void navigate(`/attendance/mark/${classItem.id}?date=${selectedDate}`); })}>
                    <CardContent sx={{ p: 2 }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <Box sx={{ flex: 1 }}>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5 }}>
                            <Box component="h3" sx={{ fontWeight: 600 }}>{classItem.name}</Box>
                            {isMarked && (
                              <Badge variant="default" sx={{ bgcolor: 'success.main' }}>
                                <CheckCircleIcon sx={{ height: 12, width: 12, mr: 0.5 }} />
                                Marked
                              </Badge>
                            )}
                          </Box>
                          <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{classItem.course}</Box>
                          <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
                            <AccessTimeIcon sx={{ height: 12, width: 12, display: 'inline', mr: 0.5 }} />
                            {classItem.time}
                          </Box>
                        </Box>
                        <Button
                          variant={isMarked ? "outline" : "default"}
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            void navigate(`/attendance/mark/${classItem.id}?date=${selectedDate}`); // void: navigate does not reject
                          }}
                        >
                          {isMarked ? "View/Edit" : "Mark Attendance"}
                          <ArrowForwardIcon sx={{ ml: 1, height: 16, width: 16 }} />
                        </Button>
                      </Box>
                    </CardContent>
                  </Card>
                );
              })}
            </Box>
          ) : (
            <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
              <CalendarMonthIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.5 }} />
              <p>No classes scheduled for {formatDbDate(selectedDate, "MMMM d, yyyy")}</p>
              <Box component="p" sx={{ fontSize: '0.875rem', mt: 1 }}>Select a different date or contact your administrator</Box>
            </Box>
          )}
        </CardContent>
      </Card>

      {/* Quick Stats */}
      {attendanceSessions && attendanceSessions.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Today's Summary</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ gridTemplateColumns: { md: 'repeat(2, 1fr)' } ,  display: 'grid', gap: 2 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                <Box sx={{ p: 1.5, borderRadius: '8px' }}>
                  <HowToRegIcon sx={{ height: 20, width: 20, color: 'success.main' }} />
                </Box>
                <div>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Sessions Marked</Box>
                  <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{attendanceSessions.length}</Box>
                </div>
              </Box>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                <Box sx={{ p: 1.5, borderRadius: '8px' }}>
                  <CalendarTodayIcon sx={{ height: 20, width: 20, color: 'primary.main' }} />
                </Box>
                <div>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Total Classes</Box>
                  <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{uniqueClasses.length}</Box>
                </div>
              </Box>
            </Box>
          </CardContent>
        </Card>
      )}
    </Box>
  );
};

export default TeacherAttendance;
