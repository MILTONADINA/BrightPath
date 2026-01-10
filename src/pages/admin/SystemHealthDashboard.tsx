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

interface SystemHealthMetric { id: string; metric_type: string; value: number; unit: string; recorded_at: string }

export default function SystemHealthDashboard() {
  const { t } = useTranslation('pages');
  const { metrics, isLoading, error } = useSystemHealth();

  if (isLoading) {
    return <div className="flex items-center justify-center min-h-[400px]"><CircularProgress className="h-8 w-8 animate-spin text-primary" /></div>;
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

  const getHealthColor = (value: number, type: string) => {
    if (type === "response_latency") return value < 200 ? "text-green-600" : value < 500 ? "text-yellow-600" : "text-red-600";
    return value < 60 ? "text-green-600" : value < 80 ? "text-yellow-600" : "text-red-600";
  };

  return (
    <div className="space-y-6">
      <PageHeader title="System Health" description="Monitor system health metrics" />

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">CPU Usage</CardTitle>
            <SpeedIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className={`text-2xl font-bold ${getHealthColor(latestCPU?.value || 0, "cpu")}`}>{latestCPU?.value || 0}{latestCPU?.unit || "%"}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Memory Usage</CardTitle>
            <MemoryIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent><div className={`text-2xl font-bold ${getHealthColor(latestMemory?.value || 0, "memory")}`}>{latestMemory?.value || 0}{latestMemory?.unit || "%"}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Disk Usage</CardTitle>
            <StorageIcon className="h-4 w-4 text-orange-500" />
          </CardHeader>
          <CardContent><div className={`text-2xl font-bold ${getHealthColor(latestDisk?.value || 0, "disk")}`}>{latestDisk?.value || 0}{latestDisk?.unit || "%"}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Latency</CardTitle>
            <MonitorHeartIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className={`text-2xl font-bold ${getHealthColor(latestLatency?.value || 0, "response_latency")}`}>{latestLatency?.value || 0}{latestLatency?.unit || "ms"}</div></CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Recent Metrics</CardTitle><CardDescription>{typedMetrics.length} metrics recorded</CardDescription></CardHeader>
        <CardContent>
          {typedMetrics.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Time</TableHead><TableHead>Metric</TableHead><TableHead className="text-center">Value</TableHead><TableHead className="text-center">Unit</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedMetrics.slice(0, 20).map((m) => (
                  <TableRow key={m.id}>
                    <TableCell>{format(new Date(m.recorded_at), "MMM d, h:mm:ss a")}</TableCell>
                    <TableCell className="font-medium">{m.metric_type}</TableCell>
                    <TableCell className="text-center">{m.value}</TableCell>
                    <TableCell className="text-center">{m.unit}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<div className="text-center py-12 text-muted-foreground"><MonitorHeartIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No metrics</p></div>)}
        </CardContent>
      </Card>
    </div>
  );
}
