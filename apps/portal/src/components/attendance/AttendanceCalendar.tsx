import { useState } from "react";
import Box from "@mui/material/Box";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Calendar } from "@/components/ui/calendar";
import { Badge } from "@/components/ui/badge";
import { useQuery } from "@tanstack/react-query";
import { fetchAllStudentAttendanceRows } from "@/lib/api/student-portal/attendance-pages";
import { format } from "date-fns";
import { ATTENDANCE_STATUS_VALUES } from "@/lib/constants/attendance";
import { ErrorState } from "@/components/shared/ErrorState";
import CircularProgress from "@mui/material/CircularProgress";

interface AttendanceCalendarProps {
  studentId: string;
}

export function AttendanceCalendar({ studentId }: AttendanceCalendarProps) {
  const [selectedMonth, setSelectedMonth] = useState(new Date());

  const { data: attendanceData, isLoading, error, refetch } = useQuery({
    queryKey: ["attendance-calendar", studentId, selectedMonth],
    queryFn: async () => {
      const startOfMonth = new Date(
        selectedMonth.getFullYear(),
        selectedMonth.getMonth(),
        1
      );
      const endOfMonth = new Date(
        selectedMonth.getFullYear(),
        selectedMonth.getMonth() + 1,
        0
      );

      // Per-student daily attendance lives on the dedicated student-records
      // route, which returns the paged envelope; walk every page so a month
      // is not capped at the default 25 rows.
      const records = await fetchAllStudentAttendanceRows<{ date?: string; status: string }>(
        studentId!,
        format(startOfMonth, "yyyy-MM-dd"),
        format(endOfMonth, "yyyy-MM-dd")
      );
      return records.reduce(
        (
          acc: Record<string, string>,
          record: { date?: string; status: string }
        ) => {
          const date = record.date || "";
          if (!date) return acc;
          acc[date] = record.status;
          return acc;
        },
        {}
      );
    },
    enabled: !!studentId,
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle>Attendance Calendar</CardTitle>
        <CardDescription>View attendance patterns over time</CardDescription>
        <Box sx={{ display: 'flex', gap: 1, pt: 1 }}>
          <Badge sx={{ color: 'success.main', bgcolor: 'success.light', borderColor: 'success.main' }}>
            Present
          </Badge>
          <Badge sx={{ color: 'error.main', bgcolor: 'error.light', borderColor: 'error.main' }}>
            Absent
          </Badge>
          <Badge sx={{ color: 'warning.main', bgcolor: 'warning.light', borderColor: 'warning.main' }}>
            Late
          </Badge>
          <Badge sx={{ color: 'primary.main', bgcolor: 'primary.light', borderColor: 'primary.main' }}>
            Excused
          </Badge>
          <Badge sx={{ color: 'warning.dark', bgcolor: 'warning.light', borderColor: 'warning.dark' }}>
            Half day
          </Badge>
        </Box>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
            <CircularProgress size={24} />
          </Box>
        ) : error ? (
          <ErrorState error={error} title="Attendance calendar unavailable" retry={() => void refetch()} />
        ) : <Calendar
          mode="single"
          month={selectedMonth}
          onMonthChange={setSelectedMonth}
          sx={{ borderRadius: 1, border: 1, borderColor: 'divider', '& .attendance-half-day': { bgcolor: 'warning.light' } }}
          modifiers={{
            present: (day) => {
              const dateStr = format(day, "yyyy-MM-dd");
              return (
                attendanceData?.[dateStr] === ATTENDANCE_STATUS_VALUES.PRESENT
              );
            },
            absent: (day) => {
              const dateStr = format(day, "yyyy-MM-dd");
              return (
                attendanceData?.[dateStr] === ATTENDANCE_STATUS_VALUES.ABSENT
              );
            },
            late: (day) => {
              const dateStr = format(day, "yyyy-MM-dd");
              return (
                attendanceData?.[dateStr] === ATTENDANCE_STATUS_VALUES.LATE
              );
            },
            halfDay: (day) => {
              const dateStr = format(day, "yyyy-MM-dd");
              return (
                attendanceData?.[dateStr] === ATTENDANCE_STATUS_VALUES.HALF_DAY
              );
            },
          }}
          modifiersClassNames={{

            present: "bg-success/20",
            absent: "bg-destructive/20",
            late: "bg-warning/20",
            halfDay: "attendance-half-day",
          }}
        />}
      </CardContent>
    </Card>
  );
}
