import { DashboardLayout } from "@/components/DashboardLayout";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { useSchoolAttendanceStats } from "@/hooks/useAttendance";
import { MarkAttendanceTab } from "@/components/attendance/MarkAttendanceTab";
import { AttendanceSessionsTab } from "@/components/attendance/AttendanceSessionsTab";
import { AttendanceReportsTab } from "@/components/attendance/AttendanceReportsTab";
import { UserCheck, UserX, Clock } from "lucide-react";

const Attendance = () => {
  const today = new Date().toISOString().split("T")[0];
  const { data: stats } = useSchoolAttendanceStats(today);

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div>
          <h1 className="text-3xl font-bold">Attendance Management</h1>
          <p className="text-muted-foreground">
            Mark and track student attendance
          </p>
        </div>

        {/* Today's Statistics Cards */}
        <div className="grid gap-4 md:grid-cols-4">
          <Card>
            <CardHeader className="pb-2">
              <p className="text-sm text-muted-foreground">Sessions Today</p>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold">{stats?.totalSessions || 0}</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <div className="flex items-center gap-2">
                <UserCheck className="h-4 w-4 text-success" />
                <p className="text-sm text-muted-foreground">Present</p>
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold text-success">{stats?.present || 0}</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <div className="flex items-center gap-2">
                <UserX className="h-4 w-4 text-destructive" />
                <p className="text-sm text-muted-foreground">Absent</p>
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold text-destructive">{stats?.absent || 0}</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-warning" />
                <p className="text-sm text-muted-foreground">Attendance Rate</p>
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold">{stats?.attendanceRate.toFixed(1) || 0}%</p>
            </CardContent>
          </Card>
        </div>

        {/* Tabs */}
        <Tabs defaultValue="mark" className="space-y-6">
          <TabsList>
            <TabsTrigger value="mark">Mark Attendance</TabsTrigger>
            <TabsTrigger value="sessions">Sessions</TabsTrigger>
            <TabsTrigger value="reports">Reports</TabsTrigger>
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
      </div>
    </DashboardLayout>
  );
};

export default Attendance;
