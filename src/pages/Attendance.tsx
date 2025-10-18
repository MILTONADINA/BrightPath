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
      <div className="space-y-4 sm:space-y-6">
        {/* Header */}
        <div>
          <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold">Attendance Management</h1>
          <p className="text-sm sm:text-base text-muted-foreground">
            Mark and track student attendance
          </p>
        </div>

        {/* Today's Statistics Cards */}
        <div className="grid gap-3 sm:gap-4 grid-cols-2 md:grid-cols-4">
          <Card>
            <CardHeader className="pb-2 sm:pb-3">
              <p className="text-xs sm:text-sm text-muted-foreground">Sessions Today</p>
            </CardHeader>
            <CardContent>
              <p className="text-xl sm:text-2xl font-bold">{stats?.totalSessions || 0}</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2 sm:pb-3">
              <div className="flex items-center gap-2">
                <UserCheck className="h-5 w-5 sm:h-4 sm:w-4 text-success" />
                <p className="text-xs sm:text-sm text-muted-foreground">Present</p>
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-xl sm:text-2xl font-bold text-success">{stats?.present || 0}</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2 sm:pb-3">
              <div className="flex items-center gap-2">
                <UserX className="h-5 w-5 sm:h-4 sm:w-4 text-destructive" />
                <p className="text-xs sm:text-sm text-muted-foreground">Absent</p>
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-xl sm:text-2xl font-bold text-destructive">{stats?.absent || 0}</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2 sm:pb-3">
              <div className="flex items-center gap-2">
                <Clock className="h-5 w-5 sm:h-4 sm:w-4 text-warning" />
                <p className="text-xs sm:text-sm text-muted-foreground">Attendance Rate</p>
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-xl sm:text-2xl font-bold">{stats?.attendanceRate.toFixed(1) || 0}%</p>
            </CardContent>
          </Card>
        </div>

        {/* Tabs */}
        <Tabs defaultValue="mark" className="space-y-4 sm:space-y-6">
          <TabsList className="w-full sm:w-auto">
            <TabsTrigger value="mark" className="text-xs sm:text-sm min-h-[40px] sm:min-h-[36px] touch-manipulation flex-1 sm:flex-initial">
              <span className="hidden sm:inline">Mark Attendance</span>
              <span className="sm:hidden">Mark</span>
            </TabsTrigger>
            <TabsTrigger value="sessions" className="text-xs sm:text-sm min-h-[40px] sm:min-h-[36px] touch-manipulation flex-1 sm:flex-initial">Sessions</TabsTrigger>
            <TabsTrigger value="reports" className="text-xs sm:text-sm min-h-[40px] sm:min-h-[36px] touch-manipulation flex-1 sm:flex-initial">Reports</TabsTrigger>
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
