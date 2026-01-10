import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import CancelIcon from "@mui/icons-material/Cancel";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import { Progress } from "@/components/ui/progress";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

interface AttendanceOverviewProps {
  studentId: string;
}

export function AttendanceOverview({ studentId }: AttendanceOverviewProps) {
  
  const { data: stats = { present: 0, absent: 0, late: 0, total: 0, rate: 0 }, isLoading } = useQuery({
    queryKey: ["student-attendance-stats", studentId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("attendance_records")
        .select("status")
        .eq("student_id", studentId);

      if (error) throw error;

      const total = data.length;
      const present = data.filter(r => r.status === "present").length;
      const absent = data.filter(r => r.status === "absent").length;
      const late = data.filter(r => r.status === "late").length;
      
      const rate = total > 0 ? Math.round((present / total) * 100) : 100;

      return { present, absent, late, total, rate };
    },
    enabled: !!studentId
  });

  const statItems = [
    {
      label: "Present",
      value: stats.present,
      icon: CheckCircleIcon,
      color: "text-green-500",
    },
    {
      label: "Absent",
      value: stats.absent,
      icon: CancelIcon,
      color: "text-red-500",
    },
    {
      label: "Late",
      value: stats.late,
      icon: AccessTimeIcon,
      color: "text-yellow-500",
    },
  ];

  if (isLoading) {
    return (
       <Card>
         <CardContent className="p-4 text-center">Loading attendance...</CardContent>
       </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <CalendarTodayIcon className="h-5 w-5" />
          Attendance Overview
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="p-4 bg-muted rounded-lg">
          <div className="flex items-center justify-between mb-2">
            <p className="text-sm text-muted-foreground">Attendance Rate</p>
            <p className="text-2xl font-bold">{stats.rate}%</p>
          </div>
          <Progress value={stats.rate} className="h-2" />
          <p className="text-xs text-muted-foreground mt-2">
            {stats.present} out of {stats.total} days
          </p>
        </div>

        <div className="grid grid-cols-3 gap-3">
          {statItems.map((stat) => {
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