/**
 * Performance Metrics Dashboard
 * Platform Admin - Page load times, API latency, error rates
 */

import CircularProgress from "@mui/material/CircularProgress";
import { ErrorState } from "@/components/shared/ErrorState";
import SpeedIcon from "@mui/icons-material/Speed";
import TimerIcon from "@mui/icons-material/Timer";
import ErrorIcon from "@mui/icons-material/Error";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";

import { DashboardLayout } from "@/components/DashboardLayout";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from "recharts";
import { usePlatformPerformance } from "@/hooks/usePlatformPerformance";

import Box from "@mui/material/Box";



export default function PerformanceMetricsDashboard() {
  // Fetch performance data
  const { data, isLoading, error } = usePlatformPerformance();

  const getLatencyColor = (ms: number) => {
    if (ms < 100) return "text-green-600";
    if (ms < 300) return "text-yellow-600";
    return "text-red-600";
  };

  const getErrorRateColor = (rate: number) => {
    if (rate < 0.5) return "text-green-600";
    if (rate < 1) return "text-yellow-600";
    return "text-red-600";
  };

  if (isLoading) {
    return (
      <DashboardLayout>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
          <CircularProgress size={32} />
        </Box>
      </DashboardLayout>
    );
  }


  // Error state
  if (error) {
    return (
      <ErrorState
        error={error}
        title="Failed to load"
        message="Please try again or contact support."
      />
    );
  }
  return (
    <DashboardLayout>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <div>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Performance Metrics</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            Monitor API latency, page load times, and error rates
          </Box>
        </div>

        {/* Key Metrics */}
        <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
          <Card>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Avg Latency</CardTitle>
              <TimerIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
            </CardHeader>
            <CardContent>
              <div className={`text-2xl font-bold ${getLatencyColor(data?.avgLatency || 0)}`}>
                {Math.round(data?.avgLatency || 0)}ms
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Requests (24h)</CardTitle>
              <SpeedIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{(data?.totalRequests || 0).toLocaleString()}</Box>
            </CardContent>
          </Card>
          <Card>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Error Rate</CardTitle>
              <ErrorIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
            </CardHeader>
            <CardContent>
              <div className={`text-2xl font-bold ${getErrorRateColor(data?.avgErrorRate || 0)}`}>
                {(data?.avgErrorRate || 0).toFixed(2)}%
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Uptime</CardTitle>
              <TrendingUpIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{data?.uptime != null ? `${data.uptime}%` : "N/A"}</Box>
            </CardContent>
          </Card>
        </Box>

        {/* Hourly Chart */}
        <Card>
          <CardHeader>
            <CardTitle>24-Hour Performance</CardTitle>
            <CardDescription>Latency and request volume over time</CardDescription>
          </CardHeader>
          <CardContent>
            <Box sx={{ height: '300px' }}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data?.hourlyData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="time" />
                  <YAxis yAxisId="left" />
                  <YAxis yAxisId="right" orientation="right" />
                  <Tooltip />
                  <Legend />
                  <Line yAxisId="left" type="monotone" dataKey="latency" stroke="#6366f1" name="Latency (ms)" />
                  <Line yAxisId="right" type="monotone" dataKey="requests" stroke="#22c55e" name="Requests" />
                </LineChart>
              </ResponsiveContainer>
            </Box>
          </CardContent>
        </Card>

        {/* Endpoint Performance */}
        <Card>
          <CardHeader>
            <CardTitle>API Endpoint Performance</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Endpoint</TableHead>
                  <TableHead>Avg Latency</TableHead>
                  <TableHead>P95</TableHead>
                  <TableHead>P99</TableHead>
                  <TableHead>Requests</TableHead>
                  <TableHead>Error Rate</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(!data?.endpoints || data.endpoints.length === 0) && (
                  <TableRow>
                    <TableCell colSpan={6} sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                      No endpoint telemetry available yet
                    </TableCell>
                  </TableRow>
                )}
                {data?.endpoints.map((endpoint) => (
                  <TableRow key={endpoint.endpoint}>
                    <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.875rem' }}>{endpoint.endpoint}</TableCell>
                    <TableCell className={getLatencyColor(endpoint.avg_latency_ms)}>
                      {endpoint.avg_latency_ms}ms
                    </TableCell>
                    <TableCell className={getLatencyColor(endpoint.p95_latency_ms)}>
                      {endpoint.p95_latency_ms}ms
                    </TableCell>
                    <TableCell className={getLatencyColor(endpoint.p99_latency_ms)}>
                      {endpoint.p99_latency_ms}ms
                    </TableCell>
                    <TableCell>{endpoint.request_count.toLocaleString()}</TableCell>
                    <TableCell>
                      <Badge className={endpoint.error_rate < 0.5 ? "bg-green-100 text-green-800" : endpoint.error_rate < 1 ? "bg-yellow-100 text-yellow-800" : "bg-red-100 text-red-800"}>
                        {endpoint.error_rate}%
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        {/* Page Load Performance */}
        <Card>
          <CardHeader>
            <CardTitle>Page Load Performance</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Page</TableHead>
                  <TableHead>Avg Load</TableHead>
                  <TableHead>First Contentful Paint</TableHead>
                  <TableHead>Time to Interactive</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(!data?.pageLoads || data.pageLoads.length === 0) && (
                  <TableRow>
                    <TableCell colSpan={4} sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                      No page-load telemetry available yet
                    </TableCell>
                  </TableRow>
                )}
                {data?.pageLoads.map((page) => (
                  <TableRow key={page.page}>
                    <TableCell sx={{ fontWeight: 500 }}>{page.page}</TableCell>
                    <TableCell className={getLatencyColor(page.avg_load_ms / 10)}>
                      {page.avg_load_ms}ms
                    </TableCell>
                    <TableCell>{page.first_contentful_paint}ms</TableCell>
                    <TableCell>{page.time_to_interactive}ms</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </Box>
    </DashboardLayout>
  );
}
