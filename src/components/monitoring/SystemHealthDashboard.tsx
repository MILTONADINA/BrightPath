import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import MemoryIcon from "@mui/icons-material/Memory";
import StorageIcon from "@mui/icons-material/Storage";
import TimelineIcon from "@mui/icons-material/Timeline";
import { useSystemHealth } from "@/hooks/useSystemHealth";
import { useMemo } from "react";

export const SystemHealthDashboard = ({ tenantId }: { tenantId?: string }) => {
  const { metrics, isLoading } = useSystemHealth(tenantId);

  const latestMetrics = useMemo(() => {
    if (!metrics) return null;

    const metricsByType = metrics.reduce((acc, metric) => {
      if (!acc[metric.metric_type] || new Date(metric.recorded_at) > new Date(acc[metric.metric_type].recorded_at)) {
        acc[metric.metric_type] = metric;
      }
      return acc;
    }, {} as Record<string, typeof metrics[0]>);

    return metricsByType;
  }, [metrics]);

  if (isLoading) {
    return <div>Loading system health metrics...</div>;
  }

  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">CPU Usage</CardTitle>
          <MemoryIcon className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">
            {latestMetrics?.cpu?.value.toFixed(1) || "0"}%
          </div>
          <p className="text-xs text-muted-foreground">
            Last updated: {latestMetrics?.cpu ? new Date(latestMetrics.cpu.recorded_at).toLocaleTimeString() : "Never"}
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Memory Usage</CardTitle>
          <Gauge className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">
            {latestMetrics?.memory?.value.toFixed(0) || "0"} MB
          </div>
          <p className="text-xs text-muted-foreground">
            Last updated: {latestMetrics?.memory ? new Date(latestMetrics.memory.recorded_at).toLocaleTimeString() : "Never"}
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Database</CardTitle>
          <StorageIcon className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">
            {latestMetrics?.database?.value.toFixed(0) || "0"} ms
          </div>
          <p className="text-xs text-muted-foreground">
            Query response time
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">API Response</CardTitle>
          <TimelineIcon className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">
            {latestMetrics?.api_response_time?.value.toFixed(0) || "0"} ms
          </div>
          <p className="text-xs text-muted-foreground">
            Average response time
          </p>
        </CardContent>
      </Card>
    </div>
  );
};
