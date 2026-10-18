import { useState } from "react";
import AddIcon from "@mui/icons-material/Add";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import { DashboardLayout } from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AttendanceSessionsList } from "@/components/attendance/AttendanceSessionsList";
import { AttendanceReports } from "@/components/attendance/AttendanceReports";
import { CreateSessionDialog } from "@/components/attendance/CreateSessionDialog";
import { AttendanceSummaryCards } from "@/components/attendance/AttendanceSummaryCards";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate } from "react-router-dom";
import Box from "@mui/material/Box";

const AttendanceManagement = () => {
  const { hasRole } = useAuth();
  const navigate = useNavigate();
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [activeTab, setActiveTab] = useState("sessions");

  const canMarkAttendance = hasRole("teacher") || hasRole("admin") || hasRole("principal");

  return (
    <DashboardLayout>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Attendance Management</Box>
            <Box component="p" sx={{ color: 'text.secondary' }}>
              Track and manage student attendance
            </Box>
          </div>
          {canMarkAttendance && (
            <Box sx={{ display: 'flex', gap: 1 }}>
              <Button
                variant="outline"
                onClick={() => { void navigate("/attendance/tracker"); }}
              >
                <CalendarTodayIcon sx={{ mr: 1, height: 16, width: 16 }} />
                View Records
              </Button>
              <Button onClick={() => setIsCreateDialogOpen(true)}>
                <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
                New Session
              </Button>
            </Box>
          )}
        </Box>

        <AttendanceSummaryCards />

        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList>
            <TabsTrigger value="sessions">Sessions</TabsTrigger>
            <TabsTrigger value="reports">Reports</TabsTrigger>
          </TabsList>

          <TabsContent value="sessions" sx={{ mt: 3 }}>
            <AttendanceSessionsList />
          </TabsContent>

          <TabsContent value="reports" sx={{ mt: 3 }}>
            <AttendanceReports />
          </TabsContent>
        </Tabs>

        <CreateSessionDialog
          open={isCreateDialogOpen}
          onOpenChange={setIsCreateDialogOpen}
        />
      </Box>
    </DashboardLayout>
  );
};

export default AttendanceManagement;
