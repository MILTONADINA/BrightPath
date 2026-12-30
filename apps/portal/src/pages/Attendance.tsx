import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useSchoolAttendanceStats } from "@/hooks/useAttendanceStats";
import { useHasSchoolWideAttendanceRole } from "@/hooks/useSchoolWideAttendanceAccess";
import { SchoolWideAttendanceNotice } from "@/components/attendance/SchoolWideAttendanceNotice";
import { MarkAttendanceTab } from "@/components/attendance/MarkAttendanceTab";
import { AttendanceSessionsTab } from "@/components/attendance/AttendanceSessionsTab";
import { AttendanceReportsTab } from "@/components/attendance/AttendanceReportsTab";
import { Box, Skeleton } from "@mui/material";
import type { ReactNode } from "react";
import { useTenantConfig } from "@/hooks/useTenantConfig";
import { tenantToday } from "@/lib/date/tenant-day";
import { StatusChip } from "@/components/ux";
import { AttendanceCountTiles } from "./attendance/attendance-status-ux";

const Attendance = () => {
  const { locale, isLoading: configLoading } = useTenantConfig();
  // INV-TIME-001: omit the filter while the flat tenant timezone loads so the
  // backend applies its tenant day; never send the browser's UTC day.
  // INV-TENANCY-020: today's school totals are leadership-only; other roles see the notice, not 0s.
  const hasSchoolWideRole = useHasSchoolWideAttendanceRole();
  const today = configLoading ? undefined : tenantToday(locale.timezone);
  const { data: stats, isLoading: statsLoading, isError: statsError } = useSchoolAttendanceStats(today);

  const renderStat = (node: ReactNode) => {
    if (statsLoading) return <Skeleton variant="text" width={48} height={32} />;
    if (statsError) return <Box component="span" sx={{ fontSize: '0.875rem' }}>Not available</Box>;
    return node;
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      {/* Header */}
      <div>
        <Box component="h1" sx={{ fontSize: { md: '2.25rem' }, fontWeight: 700 }}>Attendance Management</Box>
        <Box component="p" sx={{ fontSize: '1rem', color: 'text.secondary' }}>
          Mark and track student attendance
        </Box>
      </div>

      {/* Today's Statistics Cards */}
      {statsError && (
        <Box role="alert" sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1, p: 1.5, borderRadius: 1, border: 1, borderColor: 'divider', fontSize: '0.875rem' }}>
          <StatusChip tone="error" label="Stats not loaded" size="small" />
          Couldn&apos;t load today&apos;s attendance stats. Refresh the page to try again.
        </Box>
      )}
      {hasSchoolWideRole ? (
      <AttendanceCountTiles
        label="Today's attendance"
        tiles={[
          { key: 'total', label: 'Records Today', value: renderStat(stats?.total || 0) },
          { key: 'present', label: 'Present', value: renderStat(stats?.present || 0), status: 'present' },
          { key: 'absent', label: 'Absent', value: renderStat(stats?.absent || 0), status: 'absent' },
          { key: 'rate', label: 'Attendance Rate', value: renderStat(stats?.attendanceRate != null ? `${stats.attendanceRate.toFixed(1)}%` : 'No data') },
        ]}
      />
      ) : (
        <SchoolWideAttendanceNotice />
      )}

      {/* Tabs */}
      <Tabs defaultValue="mark" sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <TabsList sx={{ height: 'auto', flexWrap: 'wrap' }}>
          <TabsTrigger value="mark" sx={{ flex: 1, minHeight: '48px' }}>
            Mark Attendance
          </TabsTrigger>
          <TabsTrigger value="sessions" sx={{ flex: 1, minHeight: '48px' }}>Sessions</TabsTrigger>
          <TabsTrigger value="reports" sx={{ flex: 1, minHeight: '48px' }}>Reports</TabsTrigger>
        </TabsList>

        <TabsContent value="mark">
          <MarkAttendanceTab />
        </TabsContent>

        <TabsContent value="sessions">
          <AttendanceSessionsTab />
        </TabsContent>

        <TabsContent value="reports">
          <AttendanceReportsTab />
        </TabsContent>
      </Tabs>
    </Box>
  );
};

export default Attendance;
