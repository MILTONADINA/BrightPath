import { useState } from "react";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import BarChartIcon from "@mui/icons-material/BarChart";
import DownloadIcon from "@mui/icons-material/Download";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import PeopleIcon from "@mui/icons-material/People";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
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

      // Get total students
      const { count: totalStudents } = await supabase
        .from("students")
        .select("*", { count: "exact", head: true })
        .eq("tenant_id", profile.tenant_id)
        .eq("status", "active");

      // Get attendance rate (last 30 days)
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

      const { data: attendanceRecords } = await supabase
        .from("attendance_records")
        .select("status")
        .gte("created_at", thirtyDaysAgo.toISOString());

      const totalAttendance = attendanceRecords?.length || 0;
      const presentCount = attendanceRecords?.filter(a => a.status === "present").length || 0;
      const attendanceRate = totalAttendance > 0 ? (presentCount / totalAttendance) * 100 : 0;

      // Get average GPA from grades
      const { data: grades } = await supabase
        .from("grades")
        .select("score, assessments(total_marks)")
        .limit(1000); // Reasonable limit for calculation

      let totalScore = 0;
      let totalPossible = 0;
      grades?.forEach(grade => {
        const score = Number(grade.score) || 0;
        const possible = Number(grade.assessments?.total_marks) || 100;
        totalScore += score;
        totalPossible += possible;
      });
      const averageGPA = totalPossible > 0 ? (totalScore / totalPossible) * 4.0 : 0; // Convert to 4.0 scale

      // Get collection rate from invoices
      const { data: invoices } = await supabase
        .from("invoices")
        .select("total_amount, paid_amount")
        .eq("tenant_id", profile.tenant_id);

      const totalInvoiced = invoices?.reduce((sum, inv) => sum + (Number(inv.total_amount) || 0), 0) || 0;
      const totalCollected = invoices?.reduce((sum, inv) => sum + (Number(inv.paid_amount) || 0), 0) || 0;
      const collectionRate = totalInvoiced > 0 ? (totalCollected / totalInvoiced) * 100 : 0;

      // Calculate changes (simplified - would need historical data for real calculations)
      const changeStudents = "+0%"; // Would need historical comparison
      const changeAttendance = "+0%"; // Would need historical comparison
      const changeGPA = "+0.00"; // Would need historical comparison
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
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Analytics Dashboard</h2>
          <p className="text-muted-foreground">
            Comprehensive insights into school performance
          </p>
        </div>
        <Button onClick={() => setExportDialogOpen(true)}>
          <DownloadIcon className="mr-2 h-4 w-4" />
          Export Report
        </Button>
      </div>

      <Tabs defaultValue="overview" className="space-y-6">
        <TabsList>
          <TabsTrigger value="overview">
            <BarChartIcon className="mr-2 h-4 w-4" />
            Overview
          </TabsTrigger>
          <TabsTrigger value="academic">
            <MenuBookIcon className="mr-2 h-4 w-4" />
            Academic
          </TabsTrigger>
          <TabsTrigger value="attendance">
            <PeopleIcon className="mr-2 h-4 w-4" />
            Attendance
          </TabsTrigger>
          <TabsTrigger value="financial">
            <AttachMoneyIcon className="mr-2 h-4 w-4" />
            Financial
          </TabsTrigger>
          <TabsTrigger value="students">
            <PeopleIcon className="mr-2 h-4 w-4" />
            Students
          </TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-6">
          {isLoading ? (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
              {[...Array(4)].map((_, i) => (
                <Card key={i}>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <div className="h-4 w-24 bg-muted animate-pulse rounded" />
                    <div className="h-4 w-4 bg-muted animate-pulse rounded" />
                  </CardHeader>
                  <CardContent>
                    <div className="h-8 w-16 bg-muted animate-pulse rounded mb-2" />
                    <div className="h-3 w-32 bg-muted animate-pulse rounded" />
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
              {analyticsData?.overview.map((metric, index) => {
                const icons = [Users, BarChart3, BookOpen, DollarSign];
                const Icon = icons[index] || Users;
                return (
                  <Card key={metric.metric}>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                      <CardTitle className="text-sm font-medium">{metric.metric}</CardTitle>
                      <Icon className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                      <div className="text-2xl font-bold">{metric.value}</div>
                      <p className="text-xs text-muted-foreground">
                        {metric.change !== "+0%" && metric.change !== "+0.00"
                          ? `${metric.change} from last period`
                          : "No change data available"}
                      </p>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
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
    </div>
  );
}
