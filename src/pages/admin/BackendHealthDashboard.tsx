/**
 * Backend Health Dashboard
 * Monitor backend server and database connectivity
 */

import MonitorHeartIcon from "@mui/icons-material/MonitorHeart";
import StorageIcon from "@mui/icons-material/Storage";
import SpeedIcon from "@mui/icons-material/Speed";
import SignalCellularAltIcon from "@mui/icons-material/SignalCellularAlt";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { useBackendHealth, useConnectionQuality } from "@/hooks/useBackendHealth";

import { ErrorState } from "@/components/shared/ErrorState";
import { useTranslation } from "react-i18next";
export default function BackendHealthDashboard() {
  const { t } = useTranslation('pages');
  const { isHealthy, isDegraded, isOffline, status, latency, databaseConnected, isChecking, refetch } = useBackendHealth({ deep: true });
  const { quality, averageLatency, latencyHistory } = useConnectionQuality();

  const statusColors: Record<string, string> = { ok: "bg-green-100 text-green-800", degraded: "bg-yellow-100 text-yellow-800", offline: "bg-red-100 text-red-800" };
  const qualityColors: Record<string, string> = { excellent: "text-green-600", good: "text-blue-600", fair: "text-yellow-600", poor: "text-orange-600", offline: "text-red-600" };

  return (
    <div className="space-y-6">
      <PageHeader title="Backend Health Dashboard" description="Monitor backend server and database connectivity" />

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Status</CardTitle>
            <MonitorHeartIcon className={`h-4 w-4 ${isHealthy ? "text-green-500" : isOffline ? "text-red-500" : "text-yellow-500"}`} />
          </CardHeader>
          <CardContent>
            <Badge className={statusColors[status.status] || ""}>{status.status.toUpperCase()}</Badge>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Database</CardTitle>
            <StorageIcon className={`h-4 w-4 ${databaseConnected ? "text-green-500" : "text-red-500"}`} />
          </CardHeader>
          <CardContent><div className="text-xl font-bold">{databaseConnected ? "Connected" : "Disconnected"}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Latency</CardTitle>
            <SpeedIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-blue-600">{latency || "-"} ms</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Quality</CardTitle>
            <SignalCellularAltIcon className={`h-4 w-4 ${qualityColors[quality]}`} />
          </CardHeader>
          <CardContent><div className={`text-xl font-bold capitalize ${qualityColors[quality]}`}>{quality}</div></CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div><CardTitle>Connection Details</CardTitle><CardDescription>Real-time backend monitoring</CardDescription></div>
            <Button onClick={() => refetch()} disabled={isChecking} variant="outline" aria-label="Refresh backend status">
              {isChecking ? <CircularProgress size={16} className="mr-2" /> : null}
              Refresh
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="p-4 bg-gray-50 rounded-lg">
              <h4 className="font-medium mb-2">Average Latency</h4>
              <div className="text-3xl font-bold text-blue-600">{averageLatency || "-"} ms</div>
              <p className="text-sm text-muted-foreground mt-1">Based on last {latencyHistory.length} checks</p>
            </div>
            <div className="p-4 bg-gray-50 rounded-lg">
              <h4 className="font-medium mb-2">Last Check</h4>
              <div className="text-xl font-bold">{status.timestamp ? new Date(status.timestamp).toLocaleTimeString() : "-"}</div>
              <p className="text-sm text-muted-foreground mt-1">Checks every 30 seconds</p>
            </div>
          </div>

          <div>
            <h4 className="font-medium mb-2">Connection Health</h4>
            <Progress value={isHealthy ? 100 : isDegraded ? 50 : 0} className="h-4" />
            <div className="flex justify-between mt-2 text-sm text-muted-foreground">
              <span>Offline</span>
              <span>Degraded</span>
              <span>Healthy</span>
            </div>
          </div>

          {latencyHistory.length > 0 && (
            <div>
              <h4 className="font-medium mb-2">Recent Latency History</h4>
              <div className="flex gap-1 items-end h-16">
                {latencyHistory.map((l, i) => (
                  <div key={`latency-bin-${i}`} className="flex-1 bg-blue-500 rounded-t" style={{ height: `${Math.min(100, (l / 500) * 100)}%` }} title={`${l}ms`} />
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
