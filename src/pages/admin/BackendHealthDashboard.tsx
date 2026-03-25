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
import Box from "@mui/material/Box";
export default function BackendHealthDashboard() {
  const { t } = useTranslation('pages');
  const { isHealthy, isDegraded, isOffline, status, latency, databaseConnected, isChecking, refetch } = useBackendHealth({ deep: true });
  const { quality, averageLatency, latencyHistory } = useConnectionQuality();

  const statusColors: Record<string, string> = { ok: "bg-green-100 text-green-800", degraded: "bg-yellow-100 text-yellow-800", offline: "bg-red-100 text-red-800" };
  const qualityColors: Record<string, string> = { excellent: "text-green-600", good: "text-blue-600", fair: "text-yellow-600", poor: "text-orange-600", offline: "text-red-600" };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Backend Health Dashboard" description="Monitor backend server and database connectivity" />

      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { md: 'repeat(4, 1fr)' } }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Status</CardTitle>
            <MonitorHeartIcon sx={{ height: 16, width: 16, color: isHealthy ? 'success.main' : isOffline ? 'error.main' : 'warning.main' }} />
          </CardHeader>
          <CardContent>
            <Badge className={statusColors[status.status] || ""}>{status.status.toUpperCase()}</Badge>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Database</CardTitle>
            <StorageIcon sx={{ height: 16, width: 16, color: databaseConnected ? 'success.main' : 'error.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.25rem', fontWeight: 700 }}>{databaseConnected ? "Connected" : "Disconnected"}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Latency</CardTitle>
            <SpeedIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'blue.600' }}>{latency || "-"} ms</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Quality</CardTitle>
            <SignalCellularAltIcon className={`h-4 w-4 ${qualityColors[quality]}`} />
          </CardHeader>
          <CardContent><Box className={qualityColors[quality]} sx={{ fontSize: '1.25rem', fontWeight: 700, textTransform: 'capitalize' }}>{quality}</Box></CardContent>
        </Card>
      </Box>

      <Card>
        <CardHeader>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div><CardTitle>Connection Details</CardTitle><CardDescription>Real-time backend monitoring</CardDescription></div>
            <Button onClick={() => refetch()} disabled={isChecking} variant="outline" aria-label="Refresh backend status">
              {isChecking ? <CircularProgress size={16} sx={{ mr: 1 }} /> : null}
              Refresh
            </Button>
          </Box>
        </CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { md: 'repeat(2, 1fr)' } }}>
            <Box sx={{ p: 2, bgcolor: 'gray.50', borderRadius: '8px' }}>
              <Box component="h4" sx={{ fontWeight: 500, mb: 1 }}>Average Latency</Box>
              <Box sx={{ fontSize: '1.875rem', fontWeight: 700, color: 'blue.600' }}>{averageLatency || "-"} ms</Box>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mt: 0.5 }}>Based on last {latencyHistory.length} checks</Box>
            </Box>
            <Box sx={{ p: 2, bgcolor: 'gray.50', borderRadius: '8px' }}>
              <Box component="h4" sx={{ fontWeight: 500, mb: 1 }}>Last Check</Box>
              <Box sx={{ fontSize: '1.25rem', fontWeight: 700 }}>{status.timestamp ? new Date(status.timestamp).toLocaleTimeString() : "-"}</Box>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mt: 0.5 }}>Checks every 30 seconds</Box>
            </Box>
          </Box>

          <div>
            <Box component="h4" sx={{ fontWeight: 500, mb: 1 }}>Connection Health</Box>
            <Progress value={isHealthy ? 100 : isDegraded ? 50 : 0} sx={{ height: 16 }} />
            <Box sx={{ display: 'flex', justifyContent: 'space-between', mt: 1, fontSize: '0.875rem', color: 'text.secondary' }}>
              <span>Offline</span>
              <span>Degraded</span>
              <span>Healthy</span>
            </Box>
          </div>

          {latencyHistory.length > 0 && (
            <div>
              <Box component="h4" sx={{ fontWeight: 500, mb: 1 }}>Recent Latency History</Box>
              <Box sx={{ display: 'flex', gap: 0.5, alignItems: 'flex-end', height: '64px' }}>
                {latencyHistory.map((l, i) => (
                  <Box key={`latency-bin-${i}`} sx={{ flex: 1, bgcolor: 'primary.main', borderRadius: '4px 4px 0 0' }} style={{ height: `${Math.min(100, (l / 500) * 100)}%` }} title={`${l}ms`} />
                ))}
              </Box>
            </div>
          )}
        </CardContent>
      </Card>
    </Box>
  );
}
