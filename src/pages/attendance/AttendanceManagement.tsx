import { useState } from "react";
import { DashboardLayout } from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Plus, Calendar as CalendarIcon } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AttendanceSessionsList } from "@/components/attendance/AttendanceSessionsList";
import { AttendanceReports } from "@/components/attendance/AttendanceReports";
import { CreateSessionDialog } from "@/components/attendance/CreateSessionDialog";
import { AttendanceSummaryCards } from "@/components/attendance/AttendanceSummaryCards";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate } from "react-router-dom";

const AttendanceManagement = () => {
  const { hasRole } = useAuth();
  const navigate = useNavigate();
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [activeTab, setActiveTab] = useState("sessions");

  const canMarkAttendance = hasRole("teacher") || hasRole("admin") || hasRole("principal");

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">Attendance Management</h1>
            <p className="text-muted-foreground">
              Track and manage student attendance
            </p>
          </div>
          {canMarkAttendance && (
            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={() => navigate("/attendance/calendar")}
              >
                <CalendarIcon className="mr-2 h-4 w-4" />
                View Calendar
              </Button>
              <Button onClick={() => setIsCreateDialogOpen(true)}>
                <Plus className="mr-2 h-4 w-4" />
                New Session
              </Button>
            </div>
          )}
        </div>

        <AttendanceSummaryCards />

        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList>
            <TabsTrigger value="sessions">Sessions</TabsTrigger>
            <TabsTrigger value="reports">Reports</TabsTrigger>
          </TabsList>

          <TabsContent value="sessions" className="mt-6">
            <AttendanceSessionsList />
          </TabsContent>

          <TabsContent value="reports" className="mt-6">
            <AttendanceReports />
          </TabsContent>
        </Tabs>

        <CreateSessionDialog
          open={isCreateDialogOpen}
          onOpenChange={setIsCreateDialogOpen}
        />
      </div>
    </DashboardLayout>
  );
};

export default AttendanceManagement;
