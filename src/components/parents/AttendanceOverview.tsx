import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import CancelIcon from "@mui/icons-material/Cancel";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import { Progress } from "@/components/ui/progress";

interface AttendanceOverviewProps {
  studentId: string;
}

export function AttendanceOverview({ studentId: _studentId }: AttendanceOverviewProps) {
  // Mock data - in real app, fetch from API
  const attendanceData = {
    present: 45,
    absent: 3,
    late: 2,
    total: 50,
    rate: 90,
  };

  const stats = [
    {
      label: "Present",
      value: attendanceData.present,
      icon: CheckCircleIcon,
      color: "text-green-500",
    },
    {
      label: "Absent",
      value: attendanceData.absent,
      icon: CancelIcon,
      color: "text-red-500",
    },
    {
      label: "Late",
      value: attendanceData.late,
      icon: AccessTimeIcon,
      color: "text-yellow-500",
    },
  ];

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