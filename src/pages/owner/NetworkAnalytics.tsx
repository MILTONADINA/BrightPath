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
import {
  fetchOwnerContext,
  fetchSchoolComparison,
  fetchAggregatedReport,
  fetchSharedResources,
  fetchSchoolsDirectoryList,
  type SchoolComparisonData,
  type AggregatedReportData,
  type SharedResourceData,
} from "@/lib/api/owner";

export default function NetworkAnalytics() {
  const { user } = useAuth();
  const [dateRange, setDateRange] = useState({
    start: format(new Date(new Date().getFullYear(), 0, 1), "yyyy-MM-dd"),
    end: format(new Date(), "yyyy-MM-dd"),
  });
  const [selectedSchools, setSelectedSchools] = useState<string[]>([]);

  // Get organization context
  const { data: ownerContext } = useQuery({
    queryKey: ["owner-organization", user?.id],
    queryFn: async () => {
      try {
        return await fetchOwnerContext();
      } catch (error) {
        toast.error("Failed to load organization context");
        return null;
      }
    },
    enabled: !!user?.id,
  });

  const organizationId = ownerContext?.organization_id;

  // Get all schools in organization (for display in shared resources tab)
  const { data: schools } = useQuery({
    queryKey: ["organization-schools", organizationId],
    queryFn: async () => {
      try {
        const list = await fetchSchoolsDirectoryList();
        return list.map((s) => ({ id: s.id, name: s.name }));
      } catch (error) {
        console.warn("[NetworkAnalytics] Failed to load schools list:", error);
        return [];
      }
    },
    enabled: !!organizationId,
  });

  // Inter-school comparison data
  const { data: schoolComparison, isLoading: comparisonLoading } = useQuery({
    queryKey: ["school-comparison", organizationId, dateRange],
    queryFn: async (): Promise<SchoolComparisonData[]> => {
      try {
        return await fetchSchoolComparison(dateRange);
      } catch (error) {
        toast.error("Failed to load school comparison data");
        return [];
      }
    },
    enabled: !!organizationId && !!schools && schools.length > 0,
  });

  // Aggregated reporting
  const { data: aggregatedReport, isLoading: reportLoading } = useQuery({
    queryKey: ["aggregated-report", organizationId, dateRange],
    queryFn: async (): Promise<AggregatedReportData> => {
      try {
        return await fetchAggregatedReport(dateRange);
      } catch (error) {
        toast.error("Failed to load aggregated report");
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
    },
    enabled: !!organizationId && !!schools && schools.length > 0,
  });

  // Shared resources
  const { data: sharedResources, isLoading: resourcesLoading } = useQuery({
    queryKey: ["shared-resources", organizationId],
    queryFn: async (): Promise<SharedResourceData[]> => {
      try {
        return await fetchSharedResources();
      } catch (error) {
        console.warn("[NetworkAnalytics] Failed to load shared resources:", error);
        return [];
      }
    },
    enabled: !!organizationId && !!schools && schools.length > 0,
  });

  const handleExport = async (type: "comparison" | "report") => {
    try {
      if (type === "comparison" && schoolComparison) {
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
        const workbook = createWorkbook();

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
