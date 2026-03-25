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
import Box from "@mui/material/Box";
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
        prodConsole.warn("[NetworkAnalytics] Failed to load schools list:", error);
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
        prodConsole.warn("[NetworkAnalytics] Failed to load shared resources:", error);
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
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Network Analytics</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            Inter-school comparison, aggregated reporting, and shared resources
          </Box>
        </div>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Box sx={{ display: 'flex', gap: 1 }}>
            <Input
              type="date"
              value={dateRange.start}
              onChange={(e) =>
                setDateRange({ ...dateRange, start: e.target.value })
              }
              sx={{ width: 160 }}
            />
            <Input
              type="date"
              value={dateRange.end}
              onChange={(e) =>
                setDateRange({ ...dateRange, end: e.target.value })
              }
              sx={{ width: 160 }}
            />
          </Box>
        </Box>
      </Box>

      <Tabs defaultValue="comparison" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <TabsList>
          <TabsTrigger value="comparison">
            <BarChartIcon sx={{ mr: 1, height: 16, width: 16 }} />
            Inter-School Comparison
          </TabsTrigger>
          <TabsTrigger value="aggregated">
            <TrendingUpIcon sx={{ mr: 1, height: 16, width: 16 }} />
            Aggregated Report
          </TabsTrigger>
          <TabsTrigger value="resources">
            <ShareIcon sx={{ mr: 1, height: 16, width: 16 }} />
            Shared Resources
          </TabsTrigger>
        </TabsList>

        {/* Inter-School Comparison */}
        <TabsContent value="comparison" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Card>
            <CardHeader>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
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
                  <DownloadIcon sx={{ mr: 1, height: 16, width: 16 }} />
                  Export
                </Button>
              </Box>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', py: 6 }}>
                  <CircularProgress sx={{ height: 32, width: 32, animation: 'spin 1s linear infinite' }} />
                </Box>
              ) : (
                <Box sx={{ overflowX: 'auto' }}>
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
                          <TableCell sx={{ fontWeight: 500 }}>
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
                </Box>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Aggregated Report */}
        <TabsContent value="aggregated" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {isLoading ? (
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', py: 6 }}>
              <CircularProgress sx={{ height: 32, width: 32, animation: 'spin 1s linear infinite' }} />
            </Box>
          ) : (
            <>
              <Box sx={{ gridTemplateColumns: { lg: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
                <Card>
                  <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
                    <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>
                      Total Schools
                    </CardTitle>
                    <BusinessIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                  </CardHeader>
                  <CardContent>
                    <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
                      {aggregatedReport?.total_schools || 0}
                    </Box>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
                    <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>
                      Total Students
                    </CardTitle>
                    <PeopleIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                  </CardHeader>
                  <CardContent>
                    <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
                      {aggregatedReport?.total_students || 0}
                    </Box>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
                    <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>
                      Total Revenue
                    </CardTitle>
                    <AttachMoneyIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                  </CardHeader>
                  <CardContent>
                    <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
                      {formatCurrency(
                        aggregatedReport?.total_revenue || 0,
                        "KES"
                      )}
                    </Box>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
                    <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>
                      Avg Collection Rate
                    </CardTitle>
                    <TrendingUpIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                  </CardHeader>
                  <CardContent>
                    <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
                      {aggregatedReport?.avg_collection_rate || 0}%
                    </Box>
                  </CardContent>
                </Card>
              </Box>

              <Box sx={{ gridTemplateColumns: { md: 'repeat(2, 1fr)' } ,  display: 'grid', gap: 2 }}>
                <Card>
                  <CardHeader>
                    <CardTitle>Enrollment Trend</CardTitle>
                    <CardDescription>
                      New student enrollments over the last 6 months
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                      {aggregatedReport?.enrollment_trend.map((item, index) => (
                        <Box
                          key={index} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                          <Box component="span" sx={{ fontSize: '0.875rem' }}>{item.month}</Box>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                            <Box sx={{ width: '128px', bgcolor: 'action.hover', borderRadius: '9999px', height: '8px' }}>
                              <Box
                                sx={{ bgcolor: 'primary.main', height: 8, borderRadius: '50%' }}
                                style={{
                                  width: `${
                                    (item.count /
                                      (aggregatedReport?.total_students || 1)) *
                                    100
                                  }%`,
                                }}
                              />
                            </Box>
                            <Box component="span" sx={{ fontSize: '0.875rem', fontWeight: 500, width: 48, textAlign: 'right' }}>
                              {item.count}
                            </Box>
                          </Box>
                        </Box>
                      ))}
                    </Box>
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
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                      {aggregatedReport?.revenue_trend.map((item, index) => (
                        <Box
                          key={index} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                          <Box component="span" sx={{ fontSize: '0.875rem' }}>{item.month}</Box>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                            <Box sx={{ width: '128px', bgcolor: 'action.hover', borderRadius: '9999px', height: '8px' }}>
                              <Box
                                sx={{ bgcolor: 'primary.main', height: 8, borderRadius: '50%' }}
                                style={{
                                  width: `${
                                    (item.amount /
                                      (aggregatedReport?.total_revenue || 1)) *
                                    100
                                  }%`,
                                }}
                              />
                            </Box>
                            <Box component="span" sx={{ fontSize: '0.875rem', fontWeight: 500, width: 80, textAlign: 'right' }}>
                              {formatCurrency(item.amount, "KES")}
                            </Box>
                          </Box>
                        </Box>
                      ))}
                    </Box>
                  </CardContent>
                </Card>
              </Box>

              <Card>
                <CardHeader>
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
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
                      <DownloadIcon sx={{ mr: 1, height: 16, width: 16 }} />
                      Export Report
                    </Button>
                  </Box>
                </CardHeader>
                <CardContent>
                  <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
                    <div>
                      <Label sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                        Average Attendance Rate
                      </Label>
                      <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
                        {aggregatedReport?.avg_attendance_rate || 0}%
                      </Box>
                    </div>
                    <div>
                      <Label sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                        Average GPA
                      </Label>
                      <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
                        {aggregatedReport?.avg_gpa.toFixed(2) || "0.00"}
                      </Box>
                    </div>
                    <div>
                      <Label sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                        Total Staff
                      </Label>
                      <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
                        {aggregatedReport?.total_staff || 0}
                      </Box>
                    </div>
                    <div>
                      <Label sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                        Date Range
                      </Label>
                      <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>
                        {format(new Date(dateRange.start), "MMM d")} -{" "}
                        {format(new Date(dateRange.end), "MMM d, yyyy")}
                      </Box>
                    </div>
                  </Box>
                </CardContent>
              </Card>
            </>
          )}
        </TabsContent>

        {/* Shared Resources */}
        <TabsContent value="resources" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Card>
            <CardHeader>
              <CardTitle>Shared Resources</CardTitle>
              <CardDescription>
                Resources shared across schools in your network
              </CardDescription>
            </CardHeader>
            <CardContent>
              {resourcesLoading ? (
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', py: 6 }}>
                  <CircularProgress sx={{ height: 32, width: 32, animation: 'spin 1s linear infinite' }} />
                </Box>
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
                        <TableCell sx={{ fontWeight: 500 }}>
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
                <Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>
                  <ShareIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.5 }} />
                  <p>No shared resources found</p>
                </Box>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </Box>
  );
}
