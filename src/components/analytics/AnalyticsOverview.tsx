import { useState } from "react";
import Box from "@mui/material/Box";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import BarChartIcon from "@mui/icons-material/BarChart";
import DownloadIcon from "@mui/icons-material/Download";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import PeopleIcon from "@mui/icons-material/People";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { fetchAnalyticsOverview, type AnalyticsOverviewData } from "@/lib/api/analytics";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { AcademicAnalytics } from "./AcademicAnalytics";
import { AttendanceAnalytics } from "./AttendanceAnalytics";
import { FinancialAnalytics } from "./FinancialAnalytics";
import { StudentAnalytics } from "./StudentAnalytics";
import { AnalyticsExportDialog } from "./AnalyticsExportDialog";
import { useDashboardOverview } from "@/hooks/useDashboardData";

export function AnalyticsOverview() {
  const [exportDialogOpen, setExportDialogOpen] = useState(false);
  const { profile } = useAuth();
  const { data: dashboardData } = useDashboardOverview();

  // Fetch real analytics data
  const { data: analyticsData, isLoading } = useQuery({
    queryKey: ["analytics-overview", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return null;
      const data = await fetchAnalyticsOverview();
      const { totalStudents, attendanceRate, averageGPA, collectionRate,
        changeStudents, changeAttendance, changeGPA } = data;
      const changeCollection = "+0%"; // Would need historical comparison

      // Convert dashboard data to array format for export
      const academicArray = dashboardData?.assessments
        ? [{ draft: dashboardData.assessments.draft, verified: dashboardData.assessments.verified, total: dashboardData.assessments.total }]
        : [];

      const attendanceArray = dashboardData?.attendance
        ? [{ totalSessions: dashboardData.attendance.totalSessions, presentCount: dashboardData.attendance.presentCount, attendanceRate: dashboardData.attendance.attendanceRate }]
        : [];

      const financialArray = dashboardData?.finances
        ? [{ totalInvoiced: dashboardData.finances.totalInvoiced, totalCollected: dashboardData.finances.totalCollected, outstanding: dashboardData.finances.outstanding, collectionRate: dashboardData.finances.collectionRate }]
        : [];

      const studentsArray = dashboardData?.students
        ? [{ total: dashboardData.students.total, active: dashboardData.students.active }]
        : [];

      return {
        overview: [
          { metric: "Total Students", value: totalStudents || 0, change: changeStudents },
          { metric: "Attendance Rate", value: `${Math.round(attendanceRate * 10) / 10}%`, change: changeAttendance },
          { metric: "Average GPA", value: Math.round(averageGPA * 100) / 100, change: changeGPA },
          { metric: "Collection Rate", value: `${Math.round(collectionRate * 10) / 10}%`, change: changeCollection },
        ],
        academic: academicArray,
        attendance: attendanceArray,
        financial: financialArray,
        students: studentsArray,
      };
    },
    enabled: !!profile?.tenant_id,
  });

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <Box>
          <Box component="h2" sx={{ fontSize: '1.875rem', fontWeight: 700, letterSpacing: '-0.025em' }}>Analytics Dashboard</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            Comprehensive insights into school performance
          </Box>
        </Box>
        <Button onClick={() => setExportDialogOpen(true)}>
          <DownloadIcon sx={{ mr: 1, height: 16, width: 16 }} />
          Export Report
        </Button>
      </Box>

      <Tabs defaultValue="overview" sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <TabsList>
          <TabsTrigger value="overview">
            <BarChartIcon sx={{ mr: 1, height: 16, width: 16 }} />
            Overview
          </TabsTrigger>
          <TabsTrigger value="academic">
            <MenuBookIcon sx={{ mr: 1, height: 16, width: 16 }} />
            Academic
          </TabsTrigger>
          <TabsTrigger value="attendance">
            <PeopleIcon sx={{ mr: 1, height: 16, width: 16 }} />
            Attendance
          </TabsTrigger>
          <TabsTrigger value="financial">
            <AttachMoneyIcon sx={{ mr: 1, height: 16, width: 16 }} />
            Financial
          </TabsTrigger>
          <TabsTrigger value="students">
            <PeopleIcon sx={{ mr: 1, height: 16, width: 16 }} />
            Students
          </TabsTrigger>
        </TabsList>

        <TabsContent value="overview" sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          {isLoading ? (
            <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: 'repeat(2, 1fr)', lg: 'repeat(4, 1fr)' } }}>
              {[...Array(4)].map((_, i) => (
                <Card key={i}>
                  <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
                    <Box sx={{  height: 16, width: 96, bgcolor: 'action.hover', borderRadius: 1 ,  animation: 'pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite'  }} />
                    <Box sx={{  height: 16, width: 16, bgcolor: 'action.hover', borderRadius: 1 ,  animation: 'pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite'  }} />
                  </CardHeader>
                  <CardContent>
                    <Box sx={{  height: 32, width: 64, bgcolor: 'action.hover', borderRadius: 1, mb: 1 ,  animation: 'pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite'  }} />
                    <Box sx={{  height: 12, width: 128, bgcolor: 'action.hover', borderRadius: 1 ,  animation: 'pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite'  }} />
                  </CardContent>
                </Card>
              ))}
            </Box>
          ) : (
            <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: 'repeat(2, 1fr)', lg: 'repeat(4, 1fr)' } }}>
              {analyticsData?.overview.map((metric, index) => {
                const icons = [Users, BarChart3, BookOpen, DollarSign];
                const Icon = icons[index] || Users;
                return (
                  <Card key={metric.metric}>
                    <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
                      <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>{metric.metric}</CardTitle>
                      <Icon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                    </CardHeader>
                    <CardContent>
                      <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{metric.value}</Box>
                      <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                        {metric.change !== "+0%" && metric.change !== "+0.00"
                          ? `${metric.change} from last period`
                          : "No change data available"}
                      </Box>
                    </CardContent>
                  </Card>
                );
              })}
            </Box>
          )}
        </TabsContent>

        <TabsContent value="academic">
          <AcademicAnalytics />
        </TabsContent>

        <TabsContent value="attendance">
          <AttendanceAnalytics />
        </TabsContent>

        <TabsContent value="financial">
          <FinancialAnalytics />
        </TabsContent>

        <TabsContent value="students">
          <StudentAnalytics />
        </TabsContent>
      </Tabs>

      <AnalyticsExportDialog
        open={exportDialogOpen}
        onOpenChange={setExportDialogOpen}
        analyticsData={analyticsData || {
          overview: [],
          academic: [],
          attendance: [],
          financial: [],
          students: [],
        }}
      />
    </Box>
  );
}
