/**
 * System Health Dashboard
 * Monitor system health metrics and performance
 */

import CircularProgress from "@mui/material/CircularProgress";
import { ErrorState } from "@/components/shared/ErrorState";
import MonitorHeartIcon from "@mui/icons-material/MonitorHeart";
import MemoryIcon from "@mui/icons-material/Memory";
import StorageIcon from "@mui/icons-material/Storage";
import SpeedIcon from "@mui/icons-material/Speed";
import CloudDoneIcon from "@mui/icons-material/CloudDone";
import { PageHeader } from "@/components/shared/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useSystemHealth } from "@/hooks/useSystemHealth";
import { format, formatDistanceToNow } from "date-fns";

import Box from "@mui/material/Box";

const metricIcons: Record<string, React.ElementType> = {
  cpu: SpeedIcon,
  memory: MemoryIcon,
  storage: StorageIcon,
  api_latency: CloudDoneIcon,
  database: StorageIcon,
};

const _metricColors: Record<string, { normal: string; warning: string; critical: string }> = {
  cpu: { normal: "text-green-600", warning: "text-yellow-600", critical: "text-red-600" },
  memory: { normal: "text-green-600", warning: "text-yellow-600", critical: "text-red-600" },
  storage: { normal: "text-green-600", warning: "text-yellow-600", critical: "text-red-600" },
};

const getHealthStatus = (metricType: string, value: number) => {
  if (["cpu", "memory", "storage"].includes(metricType)) {
    if (value >= 90) return { status: "Critical", color: "bg-red-100 text-red-800" };
    if (value >= 75) return { status: "Warning", color: "bg-yellow-100 text-yellow-800" };
    return { status: "Healthy", color: "bg-green-100 text-green-800" };
  }
  if (metricType === "api_latency") {
    if (value > 1000) return { status: "Critical", color: "bg-red-100 text-red-800" };
    if (value > 500) return { status: "Warning", color: "bg-yellow-100 text-yellow-800" };
    return { status: "Healthy", color: "bg-green-100 text-green-800" };
  }
  return { status: "Normal", color: "bg-gray-100 text-gray-800" };
};

export default function SystemHealthDashboard() {
  const { metrics, isLoading, error } = useSystemHealth();

  // Defensive: the backend may return a non-array shape; never crash on .reduce/.map.
  const metricsList = Array.isArray(metrics)
    ? metrics
    : ((metrics as { data?: typeof metrics })?.data ?? []);

  // Group latest metrics by type
  const latestMetrics = metricsList.reduce((acc, metric) => {
    if (!acc[metric.metric_type] || new Date(metric.recorded_at) > new Date(acc[metric.metric_type].recorded_at)) {
      acc[metric.metric_type] = metric;
    }
    return acc;
  }, {} as Record<string, typeof metricsList[0]>);

  const metricTypes = latestMetrics ? Object.keys(latestMetrics) : [];

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
        <CircularProgress size={32} sx={{ color: 'primary.main' }} />
      </Box>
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
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader
        title="System Health"
        description="Monitor system performance and health metrics"
      />

      {/* Overall Health Status */}
      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        {metricTypes.length > 0 ? (
          metricTypes.slice(0, 4).map((type) => {
            const metric = latestMetrics![type];
            const Icon = metricIcons[type] || MonitorHeartIcon;
            const health = getHealthStatus(type, metric.value);

            return (
              <Card key={type}>
                <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
                  <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, textTransform: 'capitalize' }}>
                    {type.replace("_", " ")}
                  </CardTitle>
                  <Icon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                </CardHeader>
                <CardContent>
                  <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
                    {metric.value}
                    <Box component="span" sx={{ fontSize: '0.875rem', fontWeight: 400, color: 'text.secondary', ml: 0.5 }}>
                      {metric.unit}
                    </Box>
                  </Box>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 1 }}>
                    <Badge className={health.color}>{health.status}</Badge>
                    <Box component="span" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                      {formatDistanceToNow(new Date(metric.recorded_at), { addSuffix: true })}
                    </Box>
                  </Box>
                </CardContent>
              </Card>
            );
          })
        ) : (
          <Card sx={{ gridColumn: '1 / -1' }}>
            <CardContent sx={{ py: 6, textAlign: 'center', color: 'text.secondary' }}>
              <MonitorHeartIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} />
              <p>No health metrics available</p>
              <Box component="p" sx={{ fontSize: '0.875rem', mt: 1 }}>Metrics will appear here once the system starts collecting data</Box>
            </CardContent>
          </Card>
        )}
      </Box>

      {/* Resource Usage */}
      {latestMetrics && Object.keys(latestMetrics).length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Resource Usage</CardTitle>
            <CardDescription>Current resource utilization</CardDescription>
          </CardHeader>
          <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            {["cpu", "memory", "storage"].map((type) => {
              const metric = latestMetrics[type];
              if (!metric) return null;
              const health = getHealthStatus(type, metric.value);

              return (
                <Box key={type} sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <Box component="span" sx={{ fontWeight: 500, textTransform: 'capitalize' }}>{type}</Box>
                    <span className={health.color.replace("bg-", "text-").replace(" text-", " ")}>
                      {metric.value}{metric.unit}
                    </span>
                  </Box>
                  <Progress value={metric.value} sx={{ height: 8 }} />
                </Box>
              );
            })}
          </CardContent>
        </Card>
      )}

      {/* Recent Metrics */}
      <Card>
        <CardHeader>
          <CardTitle>Recent Metrics</CardTitle>
          <CardDescription>Latest recorded health metrics</CardDescription>
        </CardHeader>
        <CardContent>
          {metricsList.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Metric Type</TableHead>
                  <TableHead sx={{ textAlign: 'right' }}>Value</TableHead>
                  <TableHead>Unit</TableHead>
                  <TableHead sx={{ textAlign: 'center' }}>Status</TableHead>
                  <TableHead>Recorded</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {metricsList.slice(0, 20).map((metric) => {
                  const health = getHealthStatus(metric.metric_type, metric.value);
                  const Icon = metricIcons[metric.metric_type] || MonitorHeartIcon;

                  return (
                    <TableRow key={metric.id}>
                      <TableCell>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          <Icon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                          <Box component="span" sx={{ textTransform: 'capitalize' }}>{metric.metric_type.replace("_", " ")}</Box>
                        </Box>
                      </TableCell>
                      <TableCell sx={{ textAlign: 'right', fontFamily: 'monospace' }}>{metric.value}</TableCell>
                      <TableCell sx={{ color: 'text.secondary' }}>{metric.unit}</TableCell>
                      <TableCell sx={{ textAlign: 'center' }}>
                        <Badge className={health.color}>{health.status}</Badge>
                      </TableCell>
                      <TableCell>
                        <span title={format(new Date(metric.recorded_at), "PPpp")}>
                          {formatDistanceToNow(new Date(metric.recorded_at), { addSuffix: true })}
                        </span>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          ) : (
            <Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>
              <MonitorHeartIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} />
              <p>No metrics recorded yet</p>
            </Box>
          )}
        </CardContent>
      </Card>
    </Box>
  );
}
