/**
 * Attendance Stats Dashboard
 * View attendance statistics across the school
 */

import EventAvailableIcon from "@mui/icons-material/EventAvailable";
import { ErrorState } from "@/components/shared/ErrorState";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CancelIcon from "@mui/icons-material/Cancel";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { useSchoolAttendanceStats } from "@/hooks/useAttendanceStats";
import { useHasSchoolWideAttendanceRole } from "@/hooks/useSchoolWideAttendanceAccess";
import { SchoolWideAttendanceNotice } from "@/components/attendance/SchoolWideAttendanceNotice";

import Box from "@mui/material/Box";

export default function AttendanceStatsDashboard() {

  // INV-TENANCY-020: the school total is leadership-only; other roles get the notice, not an error.
  const hasSchoolWideRole = useHasSchoolWideAttendanceRole();
  const { data: stats, isLoading, error, } = useSchoolAttendanceStats();

  if (!hasSchoolWideRole) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <PageHeader title="Attendance Statistics" description="View attendance statistics across the school" />
        <SchoolWideAttendanceNotice />
      </Box>
    );
  }

  if (isLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress size={32} sx={{ color: 'primary.main' }} /></Box>;
  }

  // Error state
  if (error) {
    return (
      <ErrorState
        error={error}
        title="Failed to load"
        message="Please try again or contact support."
      />
    );
  }
  const typedStats = stats || { present: 0, absent: 0, late: 0, excused: 0, total: 0, attendanceRate: 0 };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Attendance Statistics" description="View attendance statistics across the school" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Records</CardTitle>
            <EventAvailableIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{typedStats.total}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Present</CardTitle>
            <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{typedStats.present}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Absent</CardTitle>
            <CancelIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'red.600' }}>{typedStats.absent}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Late</CardTitle>
            <AccessTimeIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'yellow.600' }}>{typedStats.late}</Box></CardContent>
        </Card>
      </Box>

      <Card>
        <CardHeader><CardTitle>Attendance Rate</CardTitle></CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          <Box sx={{ textAlign: 'center' }}>
            <Box sx={{ fontSize: '3rem', fontWeight: 700, color: 'green.600' }}>{typedStats.attendanceRate.toFixed(1)}%</Box>
            <Box component="p" sx={{ color: 'text.secondary', mt: 1 }}>Overall school attendance rate</Box>
          </Box>
          <Progress value={typedStats.attendanceRate} sx={{ height: 16 }} />
          <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
            <Box sx={{ textAlign: 'center', p: 2, bgcolor: 'green.50', borderRadius: '8px' }}>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{typedStats.present}</Box>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Present</Box>
            </Box>
            <Box sx={{ textAlign: 'center', p: 2, bgcolor: 'red.50', borderRadius: '8px' }}>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'red.600' }}>{typedStats.absent}</Box>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Absent</Box>
            </Box>
            <Box sx={{ textAlign: 'center', p: 2, bgcolor: 'yellow.50', borderRadius: '8px' }}>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'yellow.600' }}>{typedStats.late}</Box>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Late</Box>
            </Box>
            <Box sx={{ textAlign: 'center', p: 2, bgcolor: 'blue.50', borderRadius: '8px' }}>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'blue.600' }}>{typedStats.excused}</Box>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Excused</Box>
            </Box>
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
}
