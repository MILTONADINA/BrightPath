import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import EmojiEventsIcon from "@mui/icons-material/EmojiEvents";
import GpsFixedIcon from "@mui/icons-material/GpsFixed";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";

interface StaffPerformanceCardProps {
  staffId: string;
  metrics?: {
    classesAssigned: number;
    attendanceRate: number;
    gradingCompliance: number;
    studentSatisfaction: number;
  };
}

export function StaffPerformanceCard({ 
  staffId: _staffId,
  metrics = {
    classesAssigned: 0,
    attendanceRate: 0,
    gradingCompliance: 0,
    studentSatisfaction: 0,
  }
}: StaffPerformanceCardProps) {
  const performanceMetrics = [
    {
      label: "Classes Assigned",
      value: metrics.classesAssigned,
      icon: GpsFixedIcon,
      color: "text-blue-500",
    },
    {
      label: "Attendance Rate",
      value: `${metrics.attendanceRate}%`,
      progress: metrics.attendanceRate,
      icon: AccessTimeIcon,
      color: "text-green-500",
    },
    {
      label: "Grading Compliance",
      value: `${metrics.gradingCompliance}%`,
      progress: metrics.gradingCompliance,
      icon: EmojiEventsIcon,
      color: "text-purple-500",
    },
    {
      label: "Student Satisfaction",
      value: `${metrics.studentSatisfaction}%`,
      progress: metrics.studentSatisfaction,
      icon: TrendingUpIcon,
      color: "text-orange-500",
    },
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle>Performance Metrics</CardTitle>
        <CardDescription>Key performance indicators</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {performanceMetrics.map((metric, index) => {
          const Icon = metric.icon;
          return (
            <div key={index} className="space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Icon className={`h-4 w-4 ${metric.color}`} />
                  <span className="text-sm font-medium">{metric.label}</span>
                </div>
                <span className="text-sm font-bold">{metric.value}</span>
              </div>
              {metric.progress !== undefined && (
                <Progress value={metric.progress} className="h-2" />
              )}
            </div>
          );
        })}

        <div className="pt-4 border-t">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium">Overall Rating</span>
            <Badge variant="default" className="text-sm">
              Excellent
            </Badge>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
