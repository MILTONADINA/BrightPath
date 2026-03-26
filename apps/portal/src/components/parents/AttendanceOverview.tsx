import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import CancelIcon from "@mui/icons-material/Cancel";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import { Progress } from "@/components/ui/progress";
import { useQuery } from "@tanstack/react-query";
import { fetchStudentAttendanceStats } from "@/lib/api/parent";
import { Box } from "@mui/material";

interface AttendanceOverviewProps {
  studentId: string;
}

export function AttendanceOverview({ studentId }: AttendanceOverviewProps) {
  
  const { data: stats = { present: 0, absent: 0, late: 0, total: 0, rate: 0 }, isLoading } = useQuery({
    queryKey: ["student-attendance-stats", studentId],
    queryFn: () => fetchStudentAttendanceStats(studentId),
    enabled: !!studentId
  });

  const statItems = [
    {
      label: "Present",
      value: stats.present,
      icon: CheckCircleIcon,
      color: "success.main",
    },
    {
      label: "Absent",
      value: stats.absent,
      icon: CancelIcon,
      color: "error.main",
    },
    {
      label: "Late",
      value: stats.late,
      icon: AccessTimeIcon,
      color: "warning.main",
    },
  ];

  if (isLoading) {
    return (
       <Card>
         <CardContent sx={{ p: 2, textAlign: 'center' }}>Loading attendance...</CardContent>
       </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <CalendarTodayIcon sx={{ height: 20, width: 20 }} />
          Attendance Overview
        </CardTitle>
      </CardHeader>
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Box sx={{ p: 2, bgcolor: 'grey.100', borderRadius: 2 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Attendance Rate</Box>
            <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats.rate}%</Box>
          </Box>
          <Progress value={stats.rate} sx={{ height: 8 }} />
          <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 1 }}>
            {stats.present} out of {stats.total} days
          </Box>
        </Box>

        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 1.5 }}>
          {statItems.map((stat) => {
            const Icon = stat.icon;
            return (
              <Box key={stat.label} sx={{ textAlign: 'center', p: 1.5, border: 1, borderColor: 'divider', borderRadius: 2 }}>
                <Icon sx={{ height: 20, width: 20, mx: 'auto', mb: 1, display: 'block', color: stat.color }} />
                <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stat.value}</Box>
                <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>{stat.label}</Box>
              </Box>
            );
          })}
        </Box>
      </CardContent>
    </Card>
  );
}
