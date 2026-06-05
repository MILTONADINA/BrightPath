import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import MemoryIcon from "@mui/icons-material/Memory";
import SpeedIcon from "@mui/icons-material/Speed";
import StorageIcon from "@mui/icons-material/Storage";
import TimelineIcon from "@mui/icons-material/Timeline";
import { useSystemHealth } from "@/hooks/useSystemHealth";
import { useMemo } from "react";
import { Box } from "@mui/material";

export const SystemHealthDashboard = ({ tenantId }: { tenantId?: string }) => {
  const { metrics, isLoading } = useSystemHealth(tenantId);

  const latestMetrics = useMemo(() => {
    if (!Array.isArray(metrics)) return null;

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
    <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { lg: 'repeat(4, 1fr)' } }}>
      <Card>
        <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
          <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>CPU Usage</CardTitle>
          <MemoryIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
        </CardHeader>
        <CardContent>
          <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
            {latestMetrics?.cpu?.value.toFixed(1) || "0"}%
          </Box>
          <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
            Last updated: {latestMetrics?.cpu ? new Date(latestMetrics.cpu.recorded_at).toLocaleTimeString() : "Never"}
          </Box>
        </CardContent>
      </Card>

      <Card>
        <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
          <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Memory Usage</CardTitle>
          <SpeedIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
        </CardHeader>
        <CardContent>
          <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
            {latestMetrics?.memory?.value.toFixed(0) || "0"} MB
          </Box>
          <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
            Last updated: {latestMetrics?.memory ? new Date(latestMetrics.memory.recorded_at).toLocaleTimeString() : "Never"}
          </Box>
        </CardContent>
      </Card>

      <Card>
        <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
          <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Database</CardTitle>
          <StorageIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
        </CardHeader>
        <CardContent>
          <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
            {latestMetrics?.database?.value.toFixed(0) || "0"} ms
          </Box>
          <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
            Query response time
          </Box>
        </CardContent>
      </Card>

      <Card>
        <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
          <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>API Response</CardTitle>
          <TimelineIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
        </CardHeader>
        <CardContent>
          <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
            {latestMetrics?.api_response_time?.value.toFixed(0) || "0"} ms
          </Box>
          <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
            Average response time
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
};
