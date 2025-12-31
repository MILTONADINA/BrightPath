/**
 * Network-Wide Analytics for Owner/Group Tenants
 * Inter-school comparison, aggregated reporting, and shared resources
 */

import { useState } from "react";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import BarChartIcon from "@mui/icons-material/BarChart";
import BusinessIcon from "@mui/icons-material/Business";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import CircularProgress from "@mui/material/CircularProgress";
import DescriptionIcon from "@mui/icons-material/Description";
import DownloadIcon from "@mui/icons-material/Download";
import PeopleIcon from "@mui/icons-material/People";
import SchoolIcon from "@mui/icons-material/School";
import ShareIcon from "@mui/icons-material/Share";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatCurrency } from "@/lib/utils";
import { format } from "date-fns";
import { toast } from "sonner";
import { createWorkbook, downloadWorkbook } from "@/lib/excel-utils";
import { prodConsole } from "@/lib/production-logger";

interface SchoolComparison {
  school_id: string;
  school_name: string;
  student_count: number;
  staff_count: number;
  total_revenue: number;
  collection_rate: number;
  attendance_rate: number;
  avg_gpa: number;
  active_plan: string | null;
}

interface AggregatedReport {
  total_schools: number;
  total_students: number;
  total_staff: number;
  total_revenue: number;
  avg_collection_rate: number;
  avg_attendance_rate: number;
  avg_gpa: number;
  enrollment_trend: Array<{ month: string; count: number }>;
  revenue_trend: Array<{ month: string; amount: number }>;
}

interface SharedResource {
  resource_type: string;
  resource_name: string;
  shared_by: string;
  shared_with: string[];
  created_at: string;
}

export default function NetworkAnalytics() {
  const { user } = useAuth();
  const [dateRange, setDateRange] = useState({
    start: format(new Date(new Date().getFullYear(), 0, 1), "yyyy-MM-dd"),
    end: format(new Date(), "yyyy-MM-dd"),
  });
  const [selectedSchools, setSelectedSchools] = useState<string[]>([]);

  // Get organization ID
  const { data: organizationData } = useQuery({
    queryKey: ["owner-organization", user?.id],
    queryFn: async () => {
      if (!user?.id) return null;
      const { data } = await supabase
        .from("org_users")
        .select("organization_id, organizations(name)")
        .eq("user_id", user.id)
        .eq("role", "owner")
        .maybeSingle();
      return data;
    },
    enabled: !!user?.id,
  });

  const organizationId = organizationData?.organization_id;

  // Get all schools in organization
  const { data: schools } = useQuery({
    queryKey: ["organization-schools", organizationId],
    queryFn: async () => {
      if (!organizationId) return [];
      const { data } = await supabase
        .from("schools")
        .select("id, name")
        .eq("organization_id", organizationId)
        .order("name");
      return data || [];
    },
    enabled: !!organizationId,
  });

  // Inter-school comparison data
  const { data: schoolComparison, isLoading: comparisonLoading } = useQuery({
    queryKey: ["school-comparison", organizationId, dateRange],
    queryFn: async (): Promise<SchoolComparison[]> => {
      if (!organizationId || !schools) return [];

      const comparisonData = await Promise.all(
        schools.map(async (school) => {
          // Get student count
          const { count: studentCount } = await supabase
            .from("students")
            .select("*", { count: "exact", head: true })
            .eq("school_id", school.id)
            .eq("status", "active");

          // Get staff count
          const { count: staffCount } = await supabase
            .from("staff")
            .select("*", { count: "exact", head: true })
            .eq("school_id", school.id)
            .eq("status", "active");

          // Get revenue and collection rate
          const { data: invoices } = await supabase
            .from("invoices")
            .select("total_amount, paid_amount, status")
            .eq("school_id", school.id)
            .gte("created_at", dateRange.start)
            .lte("created_at", dateRange.end);

          const totalRevenue =
            invoices?.reduce(
              (sum, inv) => sum + Number(inv.paid_amount || 0),
              0
            ) || 0;
          const totalInvoiced =
            invoices?.reduce(
              (sum, inv) => sum + Number(inv.total_amount || 0),
              0
            ) || 0;
          const collectionRate =
            totalInvoiced > 0 ? (totalRevenue / totalInvoiced) * 100 : 0;

          // Get attendance rate
          const { data: attendanceRecords } = await supabase
            .from("attendance_records")
            .select("status")
            .eq("school_id", school.id)
            .gte("created_at", dateRange.start)
            .lte("created_at", dateRange.end);

          const totalRecords = attendanceRecords?.length || 0;
          const presentRecords =
            attendanceRecords?.filter((r) => r.status === "present").length ||
            0;
          const attendanceRate =
            totalRecords > 0 ? (presentRecords / totalRecords) * 100 : 0;

          // Get average GPA
          const { data: grades } = await supabase
            .from("grades")
            .select("score, assessments(total_marks)")
            .eq("school_id", school.id)
            .gte("created_at", dateRange.start)
            .lte("created_at", dateRange.end);

          const avgGpa =
            grades && grades.length > 0
              ? grades.reduce((sum, g) => {
                  const score = Number(g.score) || 0;
                  const total =
                    Number(
                      (g.assessments as { total_marks: number })?.total_marks
                    ) || 100;
                  return sum + (score / total) * 4; // Convert to 4.0 scale
                }, 0) / grades.length
              : 0;

          // Get active plan
          const { data: tenant } = await supabase
            .from("tenants")
            .select("id")
            .eq("school_id", school.id)
            .maybeSingle();

          const { data: subscription } = tenant
            ? await supabase
                .from("tenant_subscription")
                .select("plan_catalog(tier_name)")
                .eq("tenant_id", tenant.id)
                .eq("status", "active")
                .maybeSingle()
            : { data: null };

          return {
            school_id: school.id,
            school_name: school.name,
            student_count: studentCount || 0,
            staff_count: staffCount || 0,
            total_revenue: totalRevenue,
            collection_rate: Math.round(collectionRate),
            attendance_rate: Math.round(attendanceRate),
            avg_gpa: Math.round(avgGpa * 100) / 100,
            active_plan:
              (subscription?.plan_catalog as { tier_name?: string } | null)
                ?.tier_name || "Free",
          };
        })
      );

      return comparisonData;
    },
    enabled: !!organizationId && !!schools && schools.length > 0,
  });

  // Aggregated reporting
  const { data: aggregatedReport, isLoading: reportLoading } = useQuery({
    queryKey: ["aggregated-report", organizationId, dateRange],
    queryFn: async (): Promise<AggregatedReport> => {
      if (!organizationId || !schools) {
        return {
          total_schools: 0,
          total_students: 0,
          total_staff: 0,
          total_revenue: 0,
          avg_collection_rate: 0,
          avg_attendance_rate: 0,
          avg_gpa: 0,
          enrollment_trend: [],
          revenue_trend: [],
        };
      }

      const schoolIds = schools.map((s) => s.id);

      // Get totals
      const { count: totalStudents } = await supabase
        .from("students")
        .select("*", { count: "exact", head: true })
        .in("school_id", schoolIds)
        .eq("status", "active");

      const { count: totalStaff } = await supabase
        .from("staff")
        .select("*", { count: "exact", head: true })
        .in("school_id", schoolIds)
        .eq("status", "active");

      // Get revenue data
      const { data: invoices } = await supabase
        .from("invoices")
        .select("total_amount, paid_amount, created_at")
        .in("school_id", schoolIds)
        .gte("created_at", dateRange.start)
        .lte("created_at", dateRange.end);

      const totalRevenue =
        invoices?.reduce((sum, inv) => sum + Number(inv.paid_amount || 0), 0) ||
        0;
      const totalInvoiced =
        invoices?.reduce(
          (sum, inv) => sum + Number(inv.total_amount || 0),
          0
        ) || 0;
      const avgCollectionRate =
        totalInvoiced > 0 ? (totalRevenue / totalInvoiced) * 100 : 0;

      // Get attendance data
      const { data: attendanceRecords } = await supabase
        .from("attendance_records")
        .select("status")
        .in("school_id", schoolIds)
        .gte("created_at", dateRange.start)
        .lte("created_at", dateRange.end);

      const totalRecords = attendanceRecords?.length || 0;
      const presentRecords =
        attendanceRecords?.filter((r) => r.status === "present").length || 0;
      const avgAttendanceRate =
        totalRecords > 0 ? (presentRecords / totalRecords) * 100 : 0;

      // Get GPA data
      const { data: grades } = await supabase
        .from("grades")
        .select("score, assessments(total_marks), created_at")
        .in("school_id", schoolIds)
        .gte("created_at", dateRange.start)
        .lte("created_at", dateRange.end);

      const avgGpa =
        grades && grades.length > 0
          ? grades.reduce((sum, g) => {
              const score = Number(g.score) || 0;
              const total =
                Number(
                  (g.assessments as { total_marks: number })?.total_marks
                ) || 100;
              return sum + (score / total) * 4;
            }, 0) / grades.length
          : 0;

      // Enrollment trend (last 6 months)
      const enrollmentTrend: Array<{ month: string; count: number }> = [];
      for (let i = 5; i >= 0; i--) {
        const date = new Date();
        date.setMonth(date.getMonth() - i);
        const monthStart = new Date(date.getFullYear(), date.getMonth(), 1);
        const monthEnd = new Date(date.getFullYear(), date.getMonth() + 1, 0);

        const { count } = await supabase
          .from("students")
          .select("*", { count: "exact", head: true })
          .in("school_id", schoolIds)
          .gte("admission_date", monthStart.toISOString().split("T")[0])
          .lte("admission_date", monthEnd.toISOString().split("T")[0]);

        enrollmentTrend.push({
          month: format(monthStart, "MMM yyyy"),
          count: count || 0,
        });
      }

      // Revenue trend (last 6 months)
      const revenueTrend: Array<{ month: string; amount: number }> = [];
      for (let i = 5; i >= 0; i--) {
        const date = new Date();
        date.setMonth(date.getMonth() - i);
        const monthStart = new Date(date.getFullYear(), date.getMonth(), 1);
        const monthEnd = new Date(date.getFullYear(), date.getMonth() + 1, 0);

        const { data: monthInvoices } = await supabase
          .from("invoices")
          .select("paid_amount")
          .in("school_id", schoolIds)
          .gte("paid_at", monthStart.toISOString())
          .lte("paid_at", monthEnd.toISOString());

        const monthRevenue =
          monthInvoices?.reduce(
            (sum, inv) => sum + Number(inv.paid_amount || 0),
            0
          ) || 0;
        revenueTrend.push({
          month: format(monthStart, "MMM yyyy"),
          amount: monthRevenue,
        });
      }

      return {
        total_schools: schools.length,
        total_students: totalStudents || 0,
        total_staff: totalStaff || 0,
        total_revenue: totalRevenue,
        avg_collection_rate: Math.round(avgCollectionRate),
        avg_attendance_rate: Math.round(avgAttendanceRate),
        avg_gpa: Math.round(avgGpa * 100) / 100,
        enrollment_trend: enrollmentTrend,
        revenue_trend: revenueTrend,
      };
    },
    enabled: !!organizationId && !!schools && schools.length > 0,
  });

  // Shared resources
  const { data: sharedResources, isLoading: resourcesLoading } = useQuery({
    queryKey: ["shared-resources", organizationId],
    queryFn: async (): Promise<SharedResource[]> => {
      if (!organizationId) return [];

      // Get shared resources (this would depend on your actual shared resources implementation)
      // For now, we'll check for shared materials, templates, etc.
      const { data: sharedMaterials } = await supabase
        .from("materials")
        .select("id, title, created_by, school_id, created_at")
        .eq("is_shared", true)
        .in("school_id", schools?.map((s) => s.id) || []);

      return (sharedMaterials || []).map((material) => ({
        resource_type: "Material",
        resource_name: material.title,
        shared_by: material.school_id,
        shared_with: [], // Would need to query sharing relationships
        created_at: material.created_at,
      }));
    },
    enabled: !!organizationId && !!schools && schools.length > 0,
  });

  const handleExport = async (type: "comparison" | "report") => {
    try {
      if (type === "comparison" && schoolComparison) {
        // Export inter-school comparison
        const comparisonData = schoolComparison.map((school) => ({
          "School Name": school.school_name,
          Students: school.student_count,
          Staff: school.staff_count,
          "Total Revenue": formatCurrency(school.total_revenue),
          "Collection Rate (%)": school.collection_rate.toFixed(1),
          "Attendance Rate (%)": school.attendance_rate.toFixed(1),
          "Average GPA": school.avg_gpa.toFixed(2),
          "Active Plan": school.active_plan || "N/A",
        }));

        const workbook = createWorkbook();
        const worksheet = workbook.addWorksheet("School Comparison");
        if (comparisonData.length > 0) {
          worksheet.columns = Object.keys(comparisonData[0]).map((key) => ({
            header: key,
            key,
          }));
          comparisonData.forEach((row) => worksheet.addRow(row));
        }

        // Add summary sheet
        const summaryData = [
          { Metric: "Total Schools", Value: String(schoolComparison.length) },
          {
            Metric: "Total Students",
            Value: String(
              schoolComparison.reduce((sum, s) => sum + s.student_count, 0)
            ),
          },
          {
            Metric: "Total Staff",
            Value: String(
              schoolComparison.reduce((sum, s) => sum + s.staff_count, 0)
            ),
          },
          {
            Metric: "Total Revenue",
            Value: formatCurrency(
              schoolComparison.reduce((sum, s) => sum + s.total_revenue, 0)
            ),
          },
          {
            Metric: "Average Collection Rate",
            Value: `${(
              schoolComparison.reduce((sum, s) => sum + s.collection_rate, 0) /
              schoolComparison.length
            ).toFixed(1)}%`,
          },
          {
            Metric: "Average Attendance Rate",
            Value: `${(
              schoolComparison.reduce((sum, s) => sum + s.attendance_rate, 0) /
              schoolComparison.length
            ).toFixed(1)}%`,
          },
          {
            Metric: "Average GPA",
            Value: (
              schoolComparison.reduce((sum, s) => sum + s.avg_gpa, 0) /
              schoolComparison.length
            ).toFixed(2),
          },
        ];
        const summarySheet = workbook.addWorksheet("Summary");
        summarySheet.columns = [
          { header: "Metric", key: "Metric" },
          { header: "Value", key: "Value" },
        ];
        summaryData.forEach((row) => summarySheet.addRow(row));

        const timestamp = format(new Date(), "yyyy-MM-dd_HHmmss");
        await downloadWorkbook(workbook, `network_comparison_${timestamp}`);
        toast.success("School comparison exported successfully");
      } else if (type === "report" && aggregatedReport) {
        // Export aggregated report
        const workbook = createWorkbook();

        // Summary sheet
        const summaryData = [
          {
            Metric: "Total Schools",
            Value: String(aggregatedReport.total_schools),
          },
          {
            Metric: "Total Students",
            Value: String(aggregatedReport.total_students),
          },
          {
            Metric: "Total Staff",
            Value: String(aggregatedReport.total_staff),
          },
          {
            Metric: "Total Revenue",
            Value: formatCurrency(aggregatedReport.total_revenue),
          },
          {
            Metric: "Average Collection Rate",
            Value: `${aggregatedReport.avg_collection_rate}%`,
          },
          {
            Metric: "Average Attendance Rate",
            Value: `${aggregatedReport.avg_attendance_rate}%`,
          },
          { Metric: "Average GPA", Value: aggregatedReport.avg_gpa.toFixed(2) },
        ];
        const summarySheet = workbook.addWorksheet("Summary");
        summarySheet.columns = [
          { header: "Metric", key: "Metric" },
          { header: "Value", key: "Value" },
        ];
        summaryData.forEach((row) => summarySheet.addRow(row));

        // Enrollment trend sheet
        const enrollmentData = aggregatedReport.enrollment_trend.map(
          (trend) => ({
            Month: trend.month,
            "New Enrollments": String(trend.count),
          })
        );
        const enrollmentSheet = workbook.addWorksheet("Enrollment Trend");
        enrollmentSheet.columns = [
          { header: "Month", key: "Month" },
          { header: "New Enrollments", key: "New Enrollments" },
        ];
        enrollmentData.forEach((row) => enrollmentSheet.addRow(row));

        // Revenue trend sheet
        const revenueData = aggregatedReport.revenue_trend.map((trend) => ({
          Month: trend.month,
          Revenue: formatCurrency(trend.amount),
        }));
        const revenueSheet = workbook.addWorksheet("Revenue Trend");
        revenueSheet.columns = [
          { header: "Month", key: "Month" },
          { header: "Revenue", key: "Revenue" },
        ];
        revenueData.forEach((row) => revenueSheet.addRow(row));

        const timestamp = format(new Date(), "yyyy-MM-dd_HHmmss");
        await downloadWorkbook(workbook, `network_report_${timestamp}`);
        toast.success("Aggregated report exported successfully");
      } else {
        toast.error("No data available to export");
      }
    } catch (error) {
      prodConsole.error("Export error:", error);
      toast.error("Failed to export data. Please try again.");
    }
  };

  const isLoading = comparisonLoading || reportLoading || resourcesLoading;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Network Analytics</h1>
          <p className="text-muted-foreground">
            Inter-school comparison, aggregated reporting, and shared resources
          </p>
        </div>
        <div className="flex gap-2">
          <div className="flex gap-2">
            <Input
              type="date"
              value={dateRange.start}
              onChange={(e) =>
                setDateRange({ ...dateRange, start: e.target.value })
              }
              className="w-40"
            />
            <Input
              type="date"
              value={dateRange.end}
              onChange={(e) =>
                setDateRange({ ...dateRange, end: e.target.value })
              }
              className="w-40"
            />
          </div>
        </div>
      </div>

      <Tabs defaultValue="comparison" className="space-y-4">
        <TabsList>
          <TabsTrigger value="comparison">
            <BarChartIcon className="mr-2 h-4 w-4" />
            Inter-School Comparison
          </TabsTrigger>
          <TabsTrigger value="aggregated">
            <TrendingUpIcon className="mr-2 h-4 w-4" />
            Aggregated Report
          </TabsTrigger>
          <TabsTrigger value="resources">
            <ShareIcon className="mr-2 h-4 w-4" />
            Shared Resources
          </TabsTrigger>
        </TabsList>

        {/* Inter-School Comparison */}
        <TabsContent value="comparison" className="space-y-4">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>School Performance Comparison</CardTitle>
                  <CardDescription>
                    Compare key metrics across all schools in your network
                  </CardDescription>
                </div>
                <Button
                  variant="outline"
                  onClick={() => handleExport("comparison")}
                >
                  <DownloadIcon className="mr-2 h-4 w-4" />
                  Export
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <div className="flex items-center justify-center py-12">
                  <CircularProgress className="h-8 w-8 animate-spin" />
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>School</TableHead>
                        <TableHead>Students</TableHead>
                        <TableHead>Staff</TableHead>
                        <TableHead>Revenue</TableHead>
                        <TableHead>Collection Rate</TableHead>
                        <TableHead>Attendance</TableHead>
                        <TableHead>Avg GPA</TableHead>
                        <TableHead>Plan</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {schoolComparison?.map((school) => (
                        <TableRow key={school.school_id}>
                          <TableCell className="font-medium">
                            {school.school_name}
                          </TableCell>
                          <TableCell>{school.student_count}</TableCell>
                          <TableCell>{school.staff_count}</TableCell>
                          <TableCell>
                            {formatCurrency(school.total_revenue, "KES")}
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant={
                                school.collection_rate >= 80
                                  ? "default"
                                  : "secondary"
                              }
                            >
                              {school.collection_rate}%
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant={
                                school.attendance_rate >= 90
                                  ? "default"
                                  : "secondary"
                              }
                            >
                              {school.attendance_rate}%
                            </Badge>
                          </TableCell>
                          <TableCell>{school.avg_gpa.toFixed(2)}</TableCell>
                          <TableCell>
                            <Badge variant="outline">
                              {school.active_plan}
                            </Badge>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Aggregated Report */}
        <TabsContent value="aggregated" className="space-y-4">
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <CircularProgress className="h-8 w-8 animate-spin" />
            </div>
          ) : (
            <>
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                <Card>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">
                      Total Schools
                    </CardTitle>
                    <BusinessIcon className="h-4 w-4 text-muted-foreground" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">
                      {aggregatedReport?.total_schools || 0}
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">
                      Total Students
                    </CardTitle>
                    <PeopleIcon className="h-4 w-4 text-muted-foreground" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">
                      {aggregatedReport?.total_students || 0}
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">
                      Total Revenue
                    </CardTitle>
                    <AttachMoneyIcon className="h-4 w-4 text-muted-foreground" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">
                      {formatCurrency(
                        aggregatedReport?.total_revenue || 0,
                        "KES"
                      )}
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">
                      Avg Collection Rate
                    </CardTitle>
                    <TrendingUpIcon className="h-4 w-4 text-muted-foreground" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">
                      {aggregatedReport?.avg_collection_rate || 0}%
                    </div>
                  </CardContent>
                </Card>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <Card>
                  <CardHeader>
                    <CardTitle>Enrollment Trend</CardTitle>
                    <CardDescription>
                      New student enrollments over the last 6 months
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2">
                      {aggregatedReport?.enrollment_trend.map((item, index) => (
                        <div
                          key={index}
                          className="flex items-center justify-between"
                        >
                          <span className="text-sm">{item.month}</span>
                          <div className="flex items-center gap-2">
                            <div className="w-32 bg-muted rounded-full h-2">
                              <div
                                className="bg-primary h-2 rounded-full"
                                style={{
                                  width: `${
                                    (item.count /
                                      (aggregatedReport?.total_students || 1)) *
                                    100
                                  }%`,
                                }}
                              />
                            </div>
                            <span className="text-sm font-medium w-12 text-right">
                              {item.count}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>Revenue Trend</CardTitle>
                    <CardDescription>
                      Monthly revenue over the last 6 months
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2">
                      {aggregatedReport?.revenue_trend.map((item, index) => (
                        <div
                          key={index}
                          className="flex items-center justify-between"
                        >
                          <span className="text-sm">{item.month}</span>
                          <div className="flex items-center gap-2">
                            <div className="w-32 bg-muted rounded-full h-2">
                              <div
                                className="bg-primary h-2 rounded-full"
                                style={{
                                  width: `${
                                    (item.amount /
                                      (aggregatedReport?.total_revenue || 1)) *
                                    100
                                  }%`,
                                }}
                              />
                            </div>
                            <span className="text-sm font-medium w-20 text-right">
                              {formatCurrency(item.amount, "KES")}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              </div>

              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle>Network Summary</CardTitle>
                      <CardDescription>
                        Aggregated metrics across all schools
                      </CardDescription>
                    </div>
                    <Button
                      variant="outline"
                      onClick={() => handleExport("report")}
                    >
                      <DownloadIcon className="mr-2 h-4 w-4" />
                      Export Report
                    </Button>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <div>
                      <Label className="text-xs text-muted-foreground">
                        Average Attendance Rate
                      </Label>
                      <p className="text-2xl font-bold">
                        {aggregatedReport?.avg_attendance_rate || 0}%
                      </p>
                    </div>
                    <div>
                      <Label className="text-xs text-muted-foreground">
                        Average GPA
                      </Label>
                      <p className="text-2xl font-bold">
                        {aggregatedReport?.avg_gpa.toFixed(2) || "0.00"}
                      </p>
                    </div>
                    <div>
                      <Label className="text-xs text-muted-foreground">
                        Total Staff
                      </Label>
                      <p className="text-2xl font-bold">
                        {aggregatedReport?.total_staff || 0}
                      </p>
                    </div>
                    <div>
                      <Label className="text-xs text-muted-foreground">
                        Date Range
                      </Label>
                      <p className="text-sm font-medium">
                        {format(new Date(dateRange.start), "MMM d")} -{" "}
                        {format(new Date(dateRange.end), "MMM d, yyyy")}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </>
          )}
        </TabsContent>

        {/* Shared Resources */}
        <TabsContent value="resources" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Shared Resources</CardTitle>
              <CardDescription>
                Resources shared across schools in your network
              </CardDescription>
            </CardHeader>
            <CardContent>
              {resourcesLoading ? (
                <div className="flex items-center justify-center py-12">
                  <CircularProgress className="h-8 w-8 animate-spin" />
                </div>
              ) : sharedResources && sharedResources.length > 0 ? (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Type</TableHead>
                      <TableHead>Name</TableHead>
                      <TableHead>Shared By</TableHead>
                      <TableHead>Date</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {sharedResources.map((resource, index) => (
                      <TableRow key={index}>
                        <TableCell>
                          <Badge variant="outline">
                            {resource.resource_type}
                          </Badge>
                        </TableCell>
                        <TableCell className="font-medium">
                          {resource.resource_name}
                        </TableCell>
                        <TableCell>
                          {schools?.find((s) => s.id === resource.shared_by)
                            ?.name || resource.shared_by}
                        </TableCell>
                        <TableCell>
                          {format(new Date(resource.created_at), "PP")}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (
                <div className="text-center py-12 text-muted-foreground">
                  <ShareIcon className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p>No shared resources found</p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
