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
import { useTranslation } from "react-i18next";

const metricIcons: Record<string, React.ElementType> = {
  cpu: SpeedIcon,
  memory: MemoryIcon,
  storage: StorageIcon,
  api_latency: CloudDoneIcon,
  database: StorageIcon,
};

const metricColors: Record<string, { normal: string; warning: string; critical: string }> = {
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
  const { t } = useTranslation('pages');
  const { metrics, isLoading, error } = useSystemHealth();

  // Group latest metrics by type
  const latestMetrics = metrics?.reduce((acc, metric) => {
    if (!acc[metric.metric_type] || new Date(metric.recorded_at) > new Date(acc[metric.metric_type].recorded_at)) {
      acc[metric.metric_type] = metric;
    }
    return acc;
  }, {} as Record<string, typeof metrics[0]>);

  const metricTypes = latestMetrics ? Object.keys(latestMetrics) : [];

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <CircularProgress className="h-8 w-8 animate-spin text-primary" />
      </div>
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
    <div className="space-y-6">
      <PageHeader
        title="System Health"
        description="Monitor system performance and health metrics"
      />

      {/* Overall Health Status */}
      <div className="grid gap-4 md:grid-cols-4">
        {metricTypes.length > 0 ? (
          metricTypes.slice(0, 4).map((type) => {
            const metric = latestMetrics![type];
            const Icon = metricIcons[type] || MonitorHeartIcon;
            const health = getHealthStatus(type, metric.value);

            return (
              <Card key={type}>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium capitalize">
                    {type.replace("_", " ")}
                  </CardTitle>
                  <Icon className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">
                    {metric.value}
                    <span className="text-sm font-normal text-muted-foreground ml-1">
                      {metric.unit}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 mt-2">
                    <Badge className={health.color}>{health.status}</Badge>
                    <span className="text-xs text-muted-foreground">
                      {formatDistanceToNow(new Date(metric.recorded_at), { addSuffix: true })}
                    </span>
                  </div>
                </CardContent>
              </Card>
            );
          })
        ) : (
          <Card className="col-span-full">
            <CardContent className="py-12 text-center text-muted-foreground">
              <MonitorHeartIcon className="h-12 w-12 mx-auto mb-4 opacity-20" />
              <p>No health metrics available</p>
              <p className="text-sm mt-2">Metrics will appear here once the system starts collecting data</p>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Resource Usage */}
      {latestMetrics && Object.keys(latestMetrics).length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Resource Usage</CardTitle>
            <CardDescription>Current resource utilization</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {["cpu", "memory", "storage"].map((type) => {
              const metric = latestMetrics[type];
              if (!metric) return null;
              const health = getHealthStatus(type, metric.value);

              return (
                <div key={type} className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-medium capitalize">{type}</span>
                    <span className={health.color.replace("bg-", "text-").replace(" text-", " ")}>
                      {metric.value}{metric.unit}
                    </span>
                  </div>
                  <Progress value={metric.value} className="h-2" />
                </div>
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
          {metrics && metrics.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Metric Type</TableHead>
                  <TableHead className="text-right">Value</TableHead>
                  <TableHead>Unit</TableHead>
                  <TableHead className="text-center">Status</TableHead>
                  <TableHead>Recorded</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {metrics.slice(0, 20).map((metric) => {
                  const health = getHealthStatus(metric.metric_type, metric.value);
                  const Icon = metricIcons[metric.metric_type] || MonitorHeartIcon;

                  return (
                    <TableRow key={metric.id}>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Icon className="h-4 w-4 text-muted-foreground" />
                          <span className="capitalize">{metric.metric_type.replace("_", " ")}</span>
                        </div>
                      </TableCell>
                      <TableCell className="text-right font-mono">{metric.value}</TableCell>
                      <TableCell className="text-muted-foreground">{metric.unit}</TableCell>
                      <TableCell className="text-center">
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
            <div className="text-center py-12 text-muted-foreground">
              <MonitorHeartIcon className="h-12 w-12 mx-auto mb-4 opacity-20" />
              <p>No metrics recorded yet</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
