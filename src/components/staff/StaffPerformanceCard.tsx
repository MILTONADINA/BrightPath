import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import EmojiEventsIcon from "@mui/icons-material/EmojiEvents";
import GpsFixedIcon from "@mui/icons-material/GpsFixed";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Box } from "@mui/material";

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
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        {performanceMetrics.map((metric) => {
          const Icon = metric.icon;
          return (
            <Box key={metric.label} sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  {/* TODO: metric.color is a Tailwind class string - requires refactoring callers to use MUI theme tokens */}
                  <Icon className={`h-4 w-4 ${metric.color}`} />
                  <Box component="span" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>{metric.label}</Box>
                </Box>
                <Box component="span" sx={{ fontSize: '0.875rem', fontWeight: 700 }}>{metric.value}</Box>
              </Box>
              {metric.progress !== undefined && (
                <Progress value={metric.progress} sx={{ height: 8 }} />
              )}
            </Box>
          );
        })}

        <Box sx={{ pt: 2, borderTop: 1, borderColor: 'divider' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Box component="span" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Overall Rating</Box>
            <Badge variant="default" sx={{ fontSize: '0.875rem' }}>
              Excellent
            </Badge>
          </Box>
        </Box>
      </CardContent>
    </Card>
  );
}
