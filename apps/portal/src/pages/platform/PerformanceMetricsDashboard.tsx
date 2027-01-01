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
import { usePlatformDatabaseSize, usePlatformPerformance } from "@/hooks/usePlatformPerformance";
import { NotMeasured } from "./NotMeasured";

import Box from "@mui/material/Box";
import Button from "@mui/material/Button";

const NO_SAMPLE = "No request was recorded to measure.";

const SIZE_FAILURES: Record<number, string> = {
  401: "Your session has ended. Sign in again to see the database size.",
  403: "Your account is not allowed to see the database size.",
};

function DatabaseSizeCard() {
  const { data, isPending, error, refetch } = usePlatformDatabaseSize();
  const status = (error as { response?: { status?: number } } | null)?.response?.status;
  return (
    <Card>
      <CardHeader><Box component="h2" sx={{ typography: 'h6', fontWeight: 600, m: 0 }}>Database size</Box></CardHeader>
      <CardContent>
        {isPending ? (
          <CircularProgress size={24} aria-label="Loading database size" />
        ) : error ? (
          <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 1 }}>
            <Box role="alert">{SIZE_FAILURES[status ?? 0] ?? "The database size could not be loaded."}</Box>
            <Button variant="outlined" onClick={() => void refetch()} sx={{ minHeight: 48 }}>Retry</Button>
          </Box>
        ) : data === null ? (
          <Box sx={{ color: 'text.secondary' }}>The server did not measure the database size.</Box>
        ) : (
          <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{data}</Box>
        )}
      </CardContent>
    </Card>
  );
}

export default function PerformanceMetricsDashboard() {
  // Fetch performance data
  const { data, isLoading, error, refetch } = usePlatformPerformance();

  const getLatencyColor = (ms: number) => {
    if (ms < 100) return "success.main";
    if (ms < 300) return "warning.main";
    return "error.main";
  };

  if (isLoading) {
    return (
      <DashboardLayout>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
          <CircularProgress size={32} aria-label="Loading performance metrics" />
        </Box>
      </DashboardLayout>
    );
  }


  // Error state
  if (error) {
    const status = (error as { response?: { status?: number } }).response?.status;
    return (
      <DashboardLayout>
        <ErrorState
          error={error}
          title="Failed to load"
          message={
            status === 503
              ? "This is not available in your school's release."
              : status === 403
                ? "Your account is not allowed to see the performance figures. They stay refused until the signed operator roster has been recorded, which happens when the server starts or at an operator write."
                : "Could not load. Try again."
          }
          retry={() => void refetch()}
        />
        <DatabaseSizeCard />
      </DashboardLayout>
    );
  }
  if (!data?.telemetryAvailable) {
    return (
      <DashboardLayout>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Performance Metrics</Box>
          <Card>
            <CardHeader><Box component="h2" sx={{ typography: 'h6', fontWeight: 600, m: 0 }}>Telemetry unavailable</Box></CardHeader>
            <CardContent><Box sx={{ color: 'text.secondary' }}>{data?.unavailableReason ?? 'Platform performance telemetry is not available for this deployment.'}</Box></CardContent>
          </Card>
          <DatabaseSizeCard />
        </Box>
      </DashboardLayout>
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

        {data.totalRequests === 0 && (
          <Box role="status">No requests recorded in the last 24 hours.</Box>
        )}
        <DatabaseSizeCard />

        {/* Key Metrics */}
        <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
          <Card>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Avg Latency</CardTitle>
              <TimerIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
            </CardHeader>
            <CardContent>
              {data.avgLatency == null ? <NotMeasured reason={NO_SAMPLE} /> : (
                <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{`${Math.round(data.avgLatency)}ms`}</Box>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Requests (24h)</CardTitle>
              <SpeedIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
            </CardHeader>
            <CardContent>
              {data.totalRequests == null ? <NotMeasured reason={NO_SAMPLE} /> : (
                <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{data.totalRequests.toLocaleString()}</Box>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Error Rate</CardTitle>
              <ErrorIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
            </CardHeader>
            <CardContent>
              {data.avgErrorRate == null ? <NotMeasured reason={NO_SAMPLE} /> : (
                <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{`${data.avgErrorRate.toFixed(2)}%`}</Box>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Uptime</CardTitle>
              <TrendingUpIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
            </CardHeader>
            <CardContent>
              {data.uptime == null ? <NotMeasured reason="The platform stores no health-check history." /> : (
                <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{`${data.uptime}%`}</Box>
              )}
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
            {data.endpoints.some((row) => row.p95_latency_ms == null || row.p99_latency_ms == null) && (
              <CardDescription>P95 and P99 are not measured: the platform stores no latency distribution.</CardDescription>
            )}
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
                    <TableCell sx={{ color: endpoint.avg_latency_ms == null ? "text.secondary" : getLatencyColor(endpoint.avg_latency_ms) }}>
                      {endpoint.avg_latency_ms == null ? "Not measured" : `${endpoint.avg_latency_ms}ms`}
                    </TableCell>
                    <TableCell sx={{ color: endpoint.p95_latency_ms == null ? "text.secondary" : getLatencyColor(endpoint.p95_latency_ms) }}>
                      {endpoint.p95_latency_ms == null ? "Not measured" : `${endpoint.p95_latency_ms}ms`}
                    </TableCell>
                    <TableCell sx={{ color: endpoint.p99_latency_ms == null ? "text.secondary" : getLatencyColor(endpoint.p99_latency_ms) }}>
                      {endpoint.p99_latency_ms == null ? "Not measured" : `${endpoint.p99_latency_ms}ms`}
                    </TableCell>
                    <TableCell>{endpoint.request_count.toLocaleString()}</TableCell>
                    <TableCell>
                      {endpoint.error_rate == null ? "Not measured" : (
                        <Badge sx={{ bgcolor: endpoint.error_rate < 0.5 ? 'success.light' : endpoint.error_rate < 1 ? 'warning.light' : 'error.light' }}>
                          {endpoint.error_rate}%
                        </Badge>
                      )}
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
                      Not measured: the platform stores no page-load timing.
                    </TableCell>
                  </TableRow>
                )}
                {data?.pageLoads.map((page) => (
                  <TableRow key={page.page}>
                    <TableCell sx={{ fontWeight: 500 }}>{page.page}</TableCell>
                    <TableCell sx={{ color: getLatencyColor(page.avg_load_ms / 10) }}>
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
