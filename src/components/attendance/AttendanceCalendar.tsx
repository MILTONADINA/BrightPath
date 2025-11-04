import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Calendar } from "@/components/ui/calendar";
import { Badge } from "@/components/ui/badge";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client.ts";
import { format } from "date-fns";

interface AttendanceCalendarProps {
  studentId: string;
}

export function AttendanceCalendar({ studentId }: AttendanceCalendarProps) {
  const [selectedMonth, setSelectedMonth] = useState(new Date());

  const { data: attendanceData } = useQuery({
    queryKey: ["attendance-calendar", studentId, selectedMonth],
    queryFn: async () => {
      const startOfMonth = new Date(selectedMonth.getFullYear(), selectedMonth.getMonth(), 1);
      const endOfMonth = new Date(selectedMonth.getFullYear(), selectedMonth.getMonth() + 1, 0);

      const { data, error } = await supabase
        .from("attendance_records")
        .select(`
          status,
          attendance_sessions!inner(date)
        `)
        .eq("student_id", studentId)
        .gte("attendance_sessions.date", format(startOfMonth, "yyyy-MM-dd"))
        .lte("attendance_sessions.date", format(endOfMonth, "yyyy-MM-dd"));

      if (error) throw error;

      return data.reduce((acc: Record<string, string>, record: { attendance_sessions: { date: string }; status: string }) => {
        const date = record.attendance_sessions.date;
        acc[date] = record.status;
        return acc;
      }, {});
    },
    enabled: !!studentId,
  });

  const getDayClassName = (day: Date) => {
    const dateStr = format(day, "yyyy-MM-dd");
    const status = attendanceData?.[dateStr];

    if (!status) return "";
    
    switch (status) {
      case "present":
        return "bg-success/20 hover:bg-success/30";
      case "absent":
        return "bg-destructive/20 hover:bg-destructive/30";
      case "late":
        return "bg-warning/20 hover:bg-warning/30";
      case "excused":
        return "bg-blue-500/20 hover:bg-blue-500/30";
      default:
        return "";
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Attendance Calendar</CardTitle>
        <CardDescription>View attendance patterns over time</CardDescription>
        <div className="flex gap-2 pt-2">
          <Badge className="bg-success/20 text-success border-success">Present</Badge>
          <Badge className="bg-destructive/20 text-destructive border-destructive">Absent</Badge>
          <Badge className="bg-warning/20 text-warning border-warning">Late</Badge>
          <Badge className="bg-blue-500/20 text-blue-500 border-blue-500">Excused</Badge>
        </div>
      </CardHeader>
      <CardContent>
        <Calendar
          mode="single"
          month={selectedMonth}
          onMonthChange={setSelectedMonth}
          className="rounded-md border"
          modifiers={{
            present: (day) => {
              const dateStr = format(day, "yyyy-MM-dd");
              return attendanceData?.[dateStr] === "present";
            },
            absent: (day) => {
              const dateStr = format(day, "yyyy-MM-dd");
              return attendanceData?.[dateStr] === "absent";
            },
            late: (day) => {
              const dateStr = format(day, "yyyy-MM-dd");
              return attendanceData?.[dateStr] === "late";
            },
          }}
          modifiersClassNames={{
            present: "bg-success/20",
            absent: "bg-destructive/20",
            late: "bg-warning/20",
          }}
        />
      </CardContent>
    </Card>
  );
}
