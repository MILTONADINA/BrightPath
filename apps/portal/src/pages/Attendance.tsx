import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import HowToRegIcon from "@mui/icons-material/HowToReg";
import PersonOffIcon from "@mui/icons-material/PersonOff";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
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
    if (statsError) return <Box component="span" sx={{ fontSize: '0.875rem', color: 'error.main' }}>—</Box>;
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
        <Box sx={{ p: 1.5, borderRadius: 1, border: 1, borderColor: 'error.light', bgcolor: 'error.lighter', color: 'error.main', fontSize: '0.875rem' }}>
          Couldn&apos;t load today&apos;s attendance stats. Showing placeholders — please refresh to try again.
        </Box>
      )}
      {hasSchoolWideRole ? (
      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', md: 'repeat(4, 1fr)' } }}>
        <Card>
          <CardHeader sx={{ pb: 1.5 }}>
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Records Today</Box>
          </CardHeader>
          <CardContent>
            <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{renderStat(stats?.total || 0)}</Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1.5 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
              <HowToRegIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Present</Box>
            </Box>
          </CardHeader>
          <CardContent>
            <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'success.main' }}>{renderStat(stats?.present || 0)}</Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1.5 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
              <PersonOffIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Absent</Box>
            </Box>
          </CardHeader>
          <CardContent>
            <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'error.main' }}>{renderStat(stats?.absent || 0)}</Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1.5 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
              <AccessTimeIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Attendance Rate</Box>
            </Box>
          </CardHeader>
          <CardContent>
            <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{renderStat(`${stats?.attendanceRate != null ? stats.attendanceRate.toFixed(1) : 0}%`)}</Box>
          </CardContent>
        </Card>
      </Box>
      ) : (
        <SchoolWideAttendanceNotice />
      )}

      {/* Tabs */}
      <Tabs defaultValue="mark" sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <TabsList>
          <TabsTrigger value="mark" sx={{ flex: 1 }}>
            Mark Attendance
          </TabsTrigger>
          <TabsTrigger value="sessions" sx={{ flex: 1 }}>Sessions</TabsTrigger>
          <TabsTrigger value="reports" sx={{ flex: 1 }}>Reports</TabsTrigger>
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
