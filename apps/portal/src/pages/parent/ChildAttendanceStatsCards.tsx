/**
 * Child Attendance - Stats Cards
 * Extracted from ChildAttendance.tsx for file size compliance
 */

import AccessTimeIcon from "@mui/icons-material/AccessTime";
import CancelIcon from "@mui/icons-material/Cancel";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ErrorIcon from "@mui/icons-material/Error";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import Box from "@mui/material/Box";
import { AttendanceHalfDayStatCard } from "@/pages/student/AttendanceHalfDayStatCard";

interface AttendanceStats {
  present: number;
  absent: number;
  late: number;
  excused: number;
  halfDay: number;
  rate: number;
}

interface ChildAttendanceStatsCardsProps {
  stats: AttendanceStats;
}

export function ChildAttendanceStatsCards({ stats }: ChildAttendanceStatsCardsProps) {
  return (
    <Box sx={{ gridTemplateColumns: { md: 'repeat(6, 1fr)' }, display: 'grid', gap: 2 }}>
      <Card>
        <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
          <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Attendance Rate</CardTitle>
          <TrendingUpIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
        </CardHeader>
        <CardContent>
          <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats.rate}%</Box>
        </CardContent>
      </Card>

      <Card>
        <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
          <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Present</CardTitle>
          <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
        </CardHeader>
        <CardContent>
          <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{stats.present}</Box>
        </CardContent>
      </Card>

      <Card>
        <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
          <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Absent</CardTitle>
          <CancelIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
        </CardHeader>
        <CardContent>
          <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'red.600' }}>{stats.absent}</Box>
        </CardContent>
      </Card>

      <Card>
        <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
          <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Late</CardTitle>
          <AccessTimeIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
        </CardHeader>
        <CardContent>
          <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'yellow.600' }}>{stats.late}</Box>
        </CardContent>
      </Card>

      <Card>
        <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
          <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Excused</CardTitle>
          <ErrorIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
        </CardHeader>
        <CardContent>
          <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'blue.600' }}>{stats.excused}</Box>
        </CardContent>
      </Card>

      <AttendanceHalfDayStatCard count={stats.halfDay} fontSize="1.5rem" />
    </Box>
  );
}
