import React from "react";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { AttendanceRecord } from "@/lib/api/student-portal";
import { format, isWeekend } from "date-fns";
import Box from "@mui/material/Box";
import { attendanceStatusLabel, getStatusIcon } from "./AttendanceCalendar.helpers";
import { dbDateLabel, localDateLabel } from "@/lib/db-calendar-date";

interface AttendanceCalendarProps {
  selectedMonth: Date;
  calendarDays: Date[];
  attendanceRecords: AttendanceRecord[] | undefined;
}

export function AttendanceCalendar({
  selectedMonth,
  calendarDays,
  attendanceRecords,
}: AttendanceCalendarProps) {
  const getAttendanceForDate = (date: Date): AttendanceRecord | undefined => {
    return attendanceRecords?.find(r => dbDateLabel(r.date) === localDateLabel(date));
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <CalendarTodayIcon sx={{ height: 20, width: 20 }} />
          Attendance Calendar - {format(selectedMonth, "MMMM yyyy")}
        </CardTitle>
        <CardDescription>Daily attendance record</CardDescription>
      </CardHeader>
      <CardContent>
        {/* Day headers */}
        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: 1, mb: 1 }}>
          {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
            <Box key={day} sx={{ textAlign: 'center', fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary', py: 1 }}>
              {day}
            </Box>
          ))}
        </Box>

        {/* Calendar grid */}
        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: 1 }}>
          {/* Empty cells for days before the month starts */}
          {Array.from({ length: calendarDays[0].getDay() }).map((_, i) => (
            <Box key={`empty-${i}`} sx={{ height: '64px' }}/>
          ))}

          {/* Calendar days */}
          {calendarDays.map((date) => {
            const attendance = getAttendanceForDate(date);
            const _isWeekendDay = isWeekend(date);
            const _isFuture = date > new Date();

            return (
              <div
                key={date.toISOString()}
              >
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <Box component="span" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>{format(date, "d")}</Box>
                  {attendance && getStatusIcon(attendance.status)}
                </Box>
                {attendance && (
                  <Box sx={{ mt: 'auto' }}>
                    <Badge
                      variant="outline"
                    >
                      {attendanceStatusLabel(attendance.status)}
                    </Badge>
                  </Box>
                )}
              </div>
            );
          })}
        </Box>

        {/* Legend */}
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mt: 2, pt: 2, borderTop: 1, borderColor: 'divider' }}>
          <Box component="span" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Legend:</Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
            <Box sx={{ width: '12px', height: '12px', borderRadius: '9999px', bgcolor: 'success.main' }}/>
            <Box component="span" sx={{ fontSize: '0.875rem' }}>Present</Box>
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
            <Box sx={{ width: '12px', height: '12px', borderRadius: '9999px', bgcolor: 'error.main' }}/>
            <Box component="span" sx={{ fontSize: '0.875rem' }}>Absent</Box>
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
            <Box sx={{ width: '12px', height: '12px', borderRadius: '9999px', bgcolor: 'warning.main' }}/>
            <Box component="span" sx={{ fontSize: '0.875rem' }}>Late</Box>
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
            <Box sx={{ width: '12px', height: '12px', borderRadius: '9999px', bgcolor: 'primary.main' }}/>
            <Box component="span" sx={{ fontSize: '0.875rem' }}>Excused</Box>
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
            <Box sx={{ width: '12px', height: '12px', borderRadius: '9999px', bgcolor: 'warning.dark' }}/>
            <Box component="span" sx={{ fontSize: '0.875rem' }}>Half day</Box>
          </Box>
        </Box>
      </CardContent>
    </Card>
  );
}
