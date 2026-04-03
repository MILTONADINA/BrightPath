/**
 * Network-Wide Analytics for Owner/Group Tenants
 * Inter-school comparison, aggregated reporting, and shared resources
 */

import BarChartIcon from "@mui/icons-material/BarChart";
import BusinessIcon from "@mui/icons-material/Business";
import CircularProgress from "@mui/material/CircularProgress";
import DownloadIcon from "@mui/icons-material/Download";
import PeopleIcon from "@mui/icons-material/People";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import ShareIcon from "@mui/icons-material/Share";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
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
import Box from "@mui/material/Box";
import { useNetworkAnalyticsPage } from "@/hooks/useNetworkAnalyticsPage";
import { exportNetworkData } from "@/components/owner/ExcelExportButton";

export default function NetworkAnalytics() {
  const {
    dateRange,
    setDateRange,
    schools,
    schoolComparison,
    aggregatedReport,
    sharedResources,
    isLoading,
    resourcesLoading,
  } = useNetworkAnalyticsPage();

  const handleExport = async (type: "comparison" | "report") => {
    await exportNetworkData({ type, schoolComparison, aggregatedReport });
  };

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
              <Box sx={{ gridTemplateColumns: { lg: 'repeat(4, 1fr)' }, display: 'grid', gap: 2 }}>
                {[
                  { label: "Total Schools", value: String(aggregatedReport?.total_schools || 0), icon: <BusinessIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} /> },
                  { label: "Total Students", value: String(aggregatedReport?.total_students || 0), icon: <PeopleIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} /> },
                  { label: "Total Revenue", value: formatCurrency(aggregatedReport?.total_revenue || 0, "KES"), icon: <AttachMoneyIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} /> },
                  { label: "Avg Collection Rate", value: `${aggregatedReport?.avg_collection_rate || 0}%`, icon: <TrendingUpIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} /> },
                ].map((stat) => (
                  <Card key={stat.label}>
                    <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
                      <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>{stat.label}</CardTitle>
                      {stat.icon}
                    </CardHeader>
                    <CardContent>
                      <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stat.value}</Box>
                    </CardContent>
                  </Card>
                ))}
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
                                sx={{ bgcolor: 'primary.main', height: 8, borderRadius: '50%', width: `${(item.count / (aggregatedReport?.total_students || 1)) * 100}%` }}}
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
                                sx={{ bgcolor: 'primary.main', height: 8, borderRadius: '50%', width: `${(item.amount / (aggregatedReport?.total_revenue || 1)) * 100}%` }}}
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
