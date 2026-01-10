import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import CancelIcon from "@mui/icons-material/Cancel";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ErrorIcon from "@mui/icons-material/Error";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";

interface AttendanceStatsCardProps {
  totalSessions: number;
  presentCount: number;
  absentCount: number;
  lateCount: number;
  excusedCount: number;
}

export function AttendanceStatsCard({
  totalSessions,
  presentCount,
  absentCount,
  lateCount,
  excusedCount,
}: AttendanceStatsCardProps) {
  const attendanceRate = totalSessions > 0 ? (presentCount / totalSessions) * 100 : 0;

  const stats = [
    {
      label: "Present",
      value: presentCount,
      icon: CheckCircleIcon,
      color: "text-success",
      bgColor: "bg-success/10",
    },
    {
      label: "Absent",
      value: absentCount,
      icon: CancelIcon,
      color: "text-destructive",
      bgColor: "bg-destructive/10",
    },
    {
      label: "Late",
      value: lateCount,
      icon: AccessTimeIcon,
      color: "text-warning",
      bgColor: "bg-warning/10",
    },
    {
      label: "Excused",
      value: excusedCount,
      icon: ErrorIcon,
      color: "text-blue-500",
      bgColor: "bg-blue-500/10",
    },
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle>Attendance Overview</CardTitle>
        <CardDescription>Summary of attendance records</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium">Attendance Rate</span>
            <span className="text-2xl font-bold">{attendanceRate.toFixed(1)}%</span>
          </div>
          <Progress value={attendanceRate} className="h-3" />
          <p className="text-xs text-muted-foreground">
            {presentCount} out of {totalSessions} sessions attended
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3">
          {stats.map((stat, index) => {
            const Icon = stat.icon;
            return (
              <div
                key={stat.label}
                className={`flex items-center gap-3 p-3 rounded-lg border ${stat.bgColor}`}
              >
                <Icon className={`h-5 w-5 ${stat.color}`} />
                <div>
                  <p className="text-sm text-muted-foreground">{stat.label}</p>
                  <p className="text-xl font-bold">{stat.value}</p>
                </div>
              </div>
            );
          })}
        </div>

        <div className="pt-4 border-t">
          <Badge
            variant={
              attendanceRate >= 90
                ? "default"
                : attendanceRate >= 75
                ? "secondary"
                : "destructive"
            }
            className="text-sm"
          >
            {attendanceRate >= 90
              ? "Excellent Attendance"
              : attendanceRate >= 75
              ? "Good Attendance"
              : "Attendance Alert"}
          </Badge>
        </div>
      </CardContent>
    </Card>
  );
}
