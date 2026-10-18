import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import StorageIcon from "@mui/icons-material/Storage";
import TableChartIcon from "@mui/icons-material/TableChart";
import { useSystemHealth } from "@/hooks/useSystemHealth";
import { useMemo } from "react";
import { Box } from "@mui/material";
import { ErrorState } from "@/components/shared/ErrorState";
import { useAuth } from "@/contexts/AuthContext";
import { useQueryClient } from "@tanstack/react-query";

export const SystemHealthDashboard = ({ tenantId }: { tenantId?: string }) => {
  const { hasRole } = useAuth();

  if (!hasRole("platform_admin")) {
    return (
      <ErrorState
        title="Platform access required"
        message="Infrastructure health is restricted to platform administrators. School telemetry is not available on this route."
      />
    );
  }

  return <PlatformSystemHealth tenantId={tenantId} />;
};

function PlatformSystemHealth({ tenantId }: { tenantId?: string }) {
  const { metrics, isLoading, error } = useSystemHealth(tenantId);
  const queryClient = useQueryClient();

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

  if (isLoading) return <Box>Loading system health metrics...</Box>;
  if (error) {
    return (
      <ErrorState
        error={error}
        title="System health unavailable"
        message="The platform health snapshot could not be loaded."
        retry={() => void queryClient.invalidateQueries({ queryKey: ["system-health", tenantId] })}
      />
    );
  }
  if (!latestMetrics || Object.keys(latestMetrics).length === 0) {
    return (
      <Box sx={{ py: 4, textAlign: 'center', color: 'text.secondary' }}>
        No platform health snapshot is available.
      </Box>
    );
  }

  const database = latestMetrics.database;
  const tableCount = latestMetrics.table_count;

  return (
    <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { md: 'repeat(2, 1fr)' } }}>
      <Card>
        <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
          <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Database Connectivity</CardTitle>
          <StorageIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
        </CardHeader>
        <CardContent>
          <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
            {database ? (database.unit === "connected" ? "Connected" : "Disconnected") : "Unavailable"}
          </Box>
          <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
            Last updated: {database ? new Date(database.recorded_at).toLocaleTimeString() : "Unavailable"}
          </Box>
        </CardContent>
      </Card>

      <Card>
        <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
          <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Public-schema Tables</CardTitle>
          <TableChartIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
        </CardHeader>
        <CardContent>
          <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
            {tableCount ? tableCount.value.toLocaleString() : "Unavailable"}
          </Box>
          <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
            Inventory count reported by the platform snapshot
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
}
