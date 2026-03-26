import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import HowToRegIcon from "@mui/icons-material/HowToReg";
import PersonOffIcon from "@mui/icons-material/PersonOff";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { useSchoolAttendanceStats } from "@/hooks/useAttendanceStats";
import { MarkAttendanceTab } from "@/components/attendance/MarkAttendanceTab";
import { AttendanceSessionsTab } from "@/components/attendance/AttendanceSessionsTab";
import { AttendanceReportsTab } from "@/components/attendance/AttendanceReportsTab";
import { Box } from "@mui/material";

const Attendance = () => {
  const today = new Date().toISOString().split("T")[0];
  const { data: stats } = useSchoolAttendanceStats(today);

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
      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gridTemplateColumns: { md: 'repeat(4, 1fr)' } }}>
        <Card>
          <CardHeader sx={{ pb: 1.5 }}>
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Sessions Today</Box>
          </CardHeader>
          <CardContent>
            <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats?.totalSessions || 0}</Box>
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
            <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'success.main' }}>{stats?.present || 0}</Box>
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
            <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'error.main' }}>{stats?.absent || 0}</Box>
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
            <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats?.attendanceRate.toFixed(1) || 0}%</Box>
          </CardContent>
        </Card>
      </Box>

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
