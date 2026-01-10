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
import { Progress } from "@/components/ui/progress";
import { DashboardLayout } from "@/components/DashboardLayout";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar, Legend } from "recharts";
import { usePlatformPerformance } from "@/hooks/usePlatformPerformance";
import { useTranslation } from "react-i18next";



export default function PerformanceMetricsDashboard() {
  const { t } = useTranslation('pages');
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
        <div className="flex items-center justify-center min-h-[400px]">
          <CircularProgress className="h-8 w-8 animate-spin" />
        </div>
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
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold">Performance Metrics</h1>
          <p className="text-muted-foreground">
            Monitor API latency, page load times, and error rates
          </p>
        </div>

        {/* Key Metrics */}
        <div className="grid gap-4 md:grid-cols-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Avg Latency</CardTitle>
              <TimerIcon className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className={`text-2xl font-bold ${getLatencyColor(data?.avgLatency || 0)}`}>
                {Math.round(data?.avgLatency || 0)}ms
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Requests (24h)</CardTitle>
              <SpeedIcon className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{(data?.totalRequests || 0).toLocaleString()}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Error Rate</CardTitle>
              <ErrorIcon className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className={`text-2xl font-bold ${getErrorRateColor(data?.avgErrorRate || 0)}`}>
                {(data?.avgErrorRate || 0).toFixed(2)}%
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Uptime</CardTitle>
              <TrendingUpIcon className="h-4 w-4 text-green-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600">{data?.uptime}%</div>
            </CardContent>
          </Card>
        </div>

        {/* Hourly Chart */}
        <Card>
          <CardHeader>
            <CardTitle>24-Hour Performance</CardTitle>
            <CardDescription>Latency and request volume over time</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[300px]">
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
            </div>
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
                {data?.endpoints.map((endpoint) => (
                  <TableRow key={endpoint.endpoint}>
                    <TableCell className="font-mono text-sm">{endpoint.endpoint}</TableCell>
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
                {data?.pageLoads.map((page) => (
                  <TableRow key={page.page}>
                    <TableCell className="font-medium">{page.page}</TableCell>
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
      </div>
    </DashboardLayout>
  );
}
