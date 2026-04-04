import React from "react";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import CancelIcon from "@mui/icons-material/Cancel";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ErrorIcon from "@mui/icons-material/Error";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { AttendanceRecord, AttendanceStatus } from "@/lib/api/student-portal";
import { format, isWeekend } from "date-fns";
import Box from "@mui/material/Box";

function getStatusIcon(status: AttendanceStatus) {
  switch (status) {
    case "present":
      return <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />;
    case "absent":
      return <CancelIcon sx={{ height: 16, width: 16, color: 'error.main' }} />;
    case "late":
      return <AccessTimeIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />;
    case "excused":
      return <ErrorIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />;
    default:
      return null;
  }
}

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
    return attendanceRecords?.find(r => {
      const recordDate = new Date(r.date);
      return recordDate.getFullYear() === date.getFullYear() &&
        recordDate.getMonth() === date.getMonth() &&
        recordDate.getDate() === date.getDate();
    });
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
                      {attendance.status}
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
            <Box sx={{ width: '12px', height: '12px', borderRadius: '9999px', bgcolor: 'green.500' }}/>
            <Box component="span" sx={{ fontSize: '0.875rem' }}>Present</Box>
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
            <Box sx={{ width: '12px', height: '12px', borderRadius: '9999px', bgcolor: 'red.500' }}/>
            <Box component="span" sx={{ fontSize: '0.875rem' }}>Absent</Box>
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
            <Box sx={{ width: '12px', height: '12px', borderRadius: '9999px', bgcolor: 'yellow.500' }}/>
            <Box component="span" sx={{ fontSize: '0.875rem' }}>Late</Box>
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
            <Box sx={{ width: '12px', height: '12px', borderRadius: '9999px', bgcolor: 'blue.500' }}/>
            <Box component="span" sx={{ fontSize: '0.875rem' }}>Excused</Box>
          </Box>
        </Box>
      </CardContent>
    </Card>
  );
}

export { getStatusIcon };
