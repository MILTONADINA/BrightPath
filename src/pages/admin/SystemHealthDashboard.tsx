/**
 * System Health Dashboard
 * View system health metrics
 */

import MonitorHeartIcon from "@mui/icons-material/MonitorHeart";
import { ErrorState } from "@/components/shared/ErrorState";
import SpeedIcon from "@mui/icons-material/Speed";
import MemoryIcon from "@mui/icons-material/Memory";
import StorageIcon from "@mui/icons-material/Storage";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useSystemHealth } from "@/hooks/useSystemHealth";
import { format } from "date-fns";
import { useTranslation } from "react-i18next";
import Box from "@mui/material/Box";

interface SystemHealthMetric { id: string; metric_type: string; value: number; unit: string; recorded_at: string }

export default function SystemHealthDashboard() {
  const { t } = useTranslation('pages');
  const { metrics, isLoading, error } = useSystemHealth();

  if (isLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress sx={{ height: 32, width: 32, animation: 'spin 1s linear infinite', color: 'primary.main' }} /></Box>;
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
  const typedMetrics = (metrics || []) as SystemHealthMetric[];
  const latestCPU = typedMetrics.find(m => m.metric_type === "cpu_usage");
  const latestMemory = typedMetrics.find(m => m.metric_type === "memory_usage");
  const latestDisk = typedMetrics.find(m => m.metric_type === "disk_usage");
  const latestLatency = typedMetrics.find(m => m.metric_type === "response_latency");

  const getHealthColor = (value: number, type: string): string => {
    if (type === "response_latency") return value < 200 ? 'success.main' : value < 500 ? 'warning.main' : 'error.main';
    return value < 60 ? 'success.main' : value < 80 ? 'warning.main' : 'error.main';
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="System Health" description="Monitor system health metrics" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>CPU Usage</CardTitle>
            <SpeedIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: getHealthColor(latestCPU?.value || 0, "cpu") }}>{latestCPU?.value || 0}{latestCPU?.unit || "%"}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Memory Usage</CardTitle>
            <MemoryIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: getHealthColor(latestMemory?.value || 0, "memory") }}>{latestMemory?.value || 0}{latestMemory?.unit || "%"}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Disk Usage</CardTitle>
            <StorageIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: getHealthColor(latestDisk?.value || 0, "disk") }}>{latestDisk?.value || 0}{latestDisk?.unit || "%"}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Latency</CardTitle>
            <MonitorHeartIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: getHealthColor(latestLatency?.value || 0, "response_latency") }}>{latestLatency?.value || 0}{latestLatency?.unit || "ms"}</Box></CardContent>
        </Card>
      </Box>

      <Card>
        <CardHeader><CardTitle>Recent Metrics</CardTitle><CardDescription>{typedMetrics.length} metrics recorded</CardDescription></CardHeader>
        <CardContent>
          {typedMetrics.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Time</TableHead><TableHead>Metric</TableHead><TableHead sx={{ textAlign: 'center' }}>Value</TableHead><TableHead sx={{ textAlign: 'center' }}>Unit</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedMetrics.slice(0, 20).map((m) => (
                  <TableRow key={m.id}>
                    <TableCell>{format(new Date(m.recorded_at), "MMM d, h:mm:ss a")}</TableCell>
                    <TableCell sx={{ fontWeight: 500 }}>{m.metric_type}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>{m.value}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>{m.unit}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><MonitorHeartIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No metrics</p></Box>)}
        </CardContent>
      </Card>
    </Box>
  );
}
