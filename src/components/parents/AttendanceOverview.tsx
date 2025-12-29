import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Calendar, CheckCircle, XCircle, Clock, Loader2, AlertCircle } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

interface AttendanceOverviewProps {
  studentId: string;
}

export function AttendanceOverview({ studentId }: AttendanceOverviewProps) {
  // Fetch real attendance data from Supabase
  const { data, isLoading, error } = useQuery({
    queryKey: ["student-attendance-overview", studentId],
    queryFn: async () => {
      if (!studentId) return null;

      // Fetch attendance records for this student
      const { data: records, error: fetchError } = await supabase
        .from("attendance_entries")
        .select("status")
        .eq("student_id", studentId);

      if (fetchError) throw fetchError;

      // Calculate statistics
      const present = (records || []).filter(r => r.status === "present").length;
      const absent = (records || []).filter(r => r.status === "absent").length;
      const late = (records || []).filter(r => r.status === "late" || r.status === "tardy").length;
      const total = present + absent + late;
      const rate = total > 0 ? Math.round((present / total) * 100) : 0;

      return { present, absent, late, total, rate };
    },
    enabled: !!studentId,
  });

  const attendanceData = data || { present: 0, absent: 0, late: 0, total: 0, rate: 0 };

  const stats = [
    {
      label: "Present",
      value: attendanceData.present,
      icon: CheckCircle,
      color: "text-green-500",
    },
    {
      label: "Absent",
      value: attendanceData.absent,
      icon: XCircle,
      color: "text-red-500",
    },
    {
      label: "Late",
      value: attendanceData.late,
      icon: Clock,
      color: "text-yellow-500",
    },
  ];

  if (isLoading) {
    return (
      <Card>
        <CardContent className="py-8 flex justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Card>
        <CardContent className="py-8 text-center text-muted-foreground">
          <AlertCircle className="mx-auto h-6 w-6 mb-2" />
          <p>Unable to load attendance</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Calendar className="h-5 w-5" />
          Attendance Overview
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="p-4 bg-muted rounded-lg">
          <div className="flex items-center justify-between mb-2">
            <p className="text-sm text-muted-foreground">Attendance Rate</p>
            <p className="text-2xl font-bold">{attendanceData.rate}%</p>
          </div>
          <Progress value={attendanceData.rate} className="h-2" />
          <p className="text-xs text-muted-foreground mt-2">
            {attendanceData.present} out of {attendanceData.total} days
          </p>
        </div>

        <div className="grid grid-cols-3 gap-3">
          {stats.map((stat) => {
            const Icon = stat.icon;
            return (
              <div key={stat.label} className="text-center p-3 border rounded-lg">
                <Icon className={`h-5 w-5 mx-auto mb-2 ${stat.color}`} />
                <p className="text-2xl font-bold">{stat.value}</p>
                <p className="text-xs text-muted-foreground">{stat.label}</p>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
