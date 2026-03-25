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
import { backendApi } from "@/lib/api/backendApi";
import { format } from "date-fns";
import { ATTENDANCE_STATUS_VALUES } from "@/lib/constants/attendance";

interface AttendanceCalendarProps {
  studentId: string;
}

export function AttendanceCalendar({ studentId }: AttendanceCalendarProps) {
  const [selectedMonth, setSelectedMonth] = useState(new Date());

  const { data: attendanceData } = useQuery({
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

      const { data } = await backendApi.get("/attendance/records", {
        params: {
          student_id: studentId,
          start_date: format(startOfMonth, "yyyy-MM-dd"),
          end_date: format(endOfMonth, "yyyy-MM-dd"),
        },
      });

      const records = data || [];
      return records.reduce(
        (
          acc: Record<string, string>,
          record: { attendance_sessions?: { date: string }; date?: string; status: string }
        ) => {
          const date = record.attendance_sessions?.date || record.date || "";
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
        </Box>
      </CardHeader>
      <CardContent>
        <Calendar
          mode="single"
          month={selectedMonth}
          onMonthChange={setSelectedMonth}
          sx={{ borderRadius: 1, border: 1, borderColor: 'divider' }}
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
          }}
          modifiersClassNames={{
            // TODO: migrate from Tailwind — react-day-picker modifiersClassNames requires CSS class names, not sx
            present: "bg-success/20",
            absent: "bg-destructive/20",
            late: "bg-warning/20",
          }}
        />
      </CardContent>
    </Card>
  );
}
