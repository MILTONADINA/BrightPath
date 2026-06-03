import Box from "@mui/material/Box";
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
      iconColor: 'success.main',
      bgSx: { bgcolor: 'success.light', opacity: 0.1 },
    },
    {
      label: "Absent",
      value: absentCount,
      icon: CancelIcon,
      iconColor: 'error.main',
      bgSx: { bgcolor: 'error.light', opacity: 0.1 },
    },
    {
      label: "Late",
      value: lateCount,
      icon: AccessTimeIcon,
      iconColor: 'warning.main',
      bgSx: { bgcolor: 'warning.light', opacity: 0.1 },
    },
    {
      label: "Excused",
      value: excusedCount,
      icon: ErrorIcon,
      iconColor: 'primary.main',
      bgSx: { bgcolor: 'primary.light', opacity: 0.1 },
    },
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle>Attendance Overview</CardTitle>
        <CardDescription>Summary of attendance records</CardDescription>
      </CardHeader>
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Box component="span" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Attendance Rate</Box>
            <Box component="span" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{attendanceRate.toFixed(1)}%</Box>
          </Box>
          <Progress value={attendanceRate} sx={{ height: 12 }} />
          <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
            {presentCount} out of {totalSessions} sessions attended
          </Box>
        </Box>

        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 1.5 }}>
          {stats.map((stat, _index) => {
            const Icon = stat.icon;
            return (
              <Box
                key={stat.label}
                sx={{ display: 'flex', alignItems: 'center', gap: 1.5, p: 1.5, borderRadius: 1, border: 1, borderColor: 'divider', ...stat.bgSx }}
              >
                <Icon sx={{ height: 20, width: 20, color: stat.iconColor }} />
                <Box>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{stat.label}</Box>
                  <Box component="p" sx={{ fontSize: '1.25rem', fontWeight: 700 }}>{stat.value}</Box>
                </Box>
              </Box>
            );
          })}
        </Box>

        <Box sx={{  pt: 2 ,  borderTop: 1, borderColor: 'divider'  }}>
          <Badge
            variant={
              attendanceRate >= 90
                ? "default"
                : attendanceRate >= 75
                ? "secondary"
                : "destructive"
            }
            sx={{ fontSize: '0.875rem' }}
          >
            {attendanceRate >= 90
              ? "Excellent Attendance"
              : attendanceRate >= 75
              ? "Good Attendance"
              : "Attendance Alert"}
          </Badge>
        </Box>
      </CardContent>
    </Card>
  );
}
