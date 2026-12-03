/**
 * Attendance Stats Dashboard
 * View attendance statistics across the school
 */

import { ErrorState } from "@/components/shared/ErrorState";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { useSchoolAttendanceStats } from "@/hooks/useAttendanceStats";
import { useHasSchoolWideAttendanceRole } from "@/hooks/useSchoolWideAttendanceAccess";
import { SchoolWideAttendanceNotice } from "@/components/attendance/SchoolWideAttendanceNotice";

import Box from "@mui/material/Box";
import { AttendanceCountTiles } from "./attendance-status-ux";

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
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress size={32} sx={{ color: 'primary.main' }} aria-label="Loading attendance statistics" /></Box>;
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
  const typedStats = stats || { present: 0, absent: 0, late: 0, excused: 0, total: 0, attendanceRate: null };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Attendance Statistics" description="View attendance statistics across the school" />

      <AttendanceCountTiles
        label="School attendance totals"
        tiles={[
          { key: "total", label: "Total Records", value: typedStats.total },
          { key: "present", label: "Present", value: typedStats.present, status: "present" },
          { key: "absent", label: "Absent", value: typedStats.absent, status: "absent" },
          { key: "late", label: "Late", value: typedStats.late, status: "late" },
          { key: "excused", label: "Excused", value: typedStats.excused, status: "excused" },
        ]}
      />

      <Card>
        <CardHeader><CardTitle>Attendance Rate</CardTitle></CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          {/* INV-TENANCY-020: no marked entries is no data, never a 0% rate. */}
          <Box sx={{ textAlign: 'center' }}>
            <Box sx={{ fontSize: '3rem', fontWeight: 700, color: 'text.primary' }}>{typedStats.attendanceRate === null ? 'No data' : `${typedStats.attendanceRate.toFixed(1)}%`}</Box>
            <Box component="p" sx={{ color: 'text.secondary', mt: 1 }}>Overall school attendance rate</Box>
          </Box>
          {typedStats.attendanceRate !== null && (
            <Progress value={typedStats.attendanceRate} sx={{ height: 16 }} aria-label={`Attendance rate ${typedStats.attendanceRate.toFixed(1)} percent`} />
          )}
        </CardContent>
      </Card>
    </Box>
  );
}
