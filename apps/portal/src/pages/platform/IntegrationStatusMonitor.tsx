/**
 * Integration Status Monitor
 * Platform Admin - Monitor third-party API health
 *
 * Wired to the real GET /platform/integrations/health probe. Statuses come from
 * real signals (a live DB round-trip + provider credential presence); there is
 * no fabricated DEFAULT_INTEGRATIONS seed and no Math.random() latency. "Check
 * All" simply re-runs the real probe (refetch). An empty/failed probe renders
 * an honest empty/error state.
 */

import { useQuery } from "@tanstack/react-query";
import CircularProgress from "@mui/material/CircularProgress";
import ApiIcon from "@mui/icons-material/Api";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ErrorIcon from "@mui/icons-material/Error";
import WarningIcon from "@mui/icons-material/Warning";
import HelpOutlineIcon from "@mui/icons-material/HelpOutline";
import RefreshIcon from "@mui/icons-material/Refresh";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { DashboardLayout } from "@/components/DashboardLayout";
import { ErrorState } from "@/components/shared/ErrorState";
import { formatDistanceToNow } from "date-fns";
import {
  fetchIntegrationHealth,
  type IntegrationHealth,
} from "@/lib/api/platform";

import Box from "@mui/material/Box";

export default function IntegrationStatusMonitor() {
  const {
    data: integrations,
    isLoading,
    isFetching,
    error,
    refetch,
  } = useQuery<IntegrationHealth[]>({
    queryKey: ["platform-integration-health"],
    queryFn: fetchIntegrationHealth,
    staleTime: 60 * 1000,
  });

  const list = integrations ?? [];

  const getStatusIcon = (status: IntegrationHealth["status"]) => {
    switch (status) {
      case "operational": return <CheckCircleIcon sx={{ height: 20, width: 20, color: 'success.main' }} />;
      case "degraded": return <WarningIcon sx={{ height: 20, width: 20, color: 'warning.main' }} />;
      case "down": return <ErrorIcon sx={{ height: 20, width: 20, color: 'error.main' }} />;
      case "not_configured": return <HelpOutlineIcon sx={{ height: 20, width: 20, color: 'text.secondary' }} />;
      default: return null;
    }
  };

  const getStatusColor = (status: IntegrationHealth["status"]): "default" | "secondary" | "destructive" | "outline" | "success" | "warning" => {
    switch (status) {
      case "operational": return "success";
      case "degraded": return "warning";
      case "down": return "destructive";
      case "not_configured": return "outline";
      default: return "outline";
    }
  };

  const getCategoryColor = (category: string): "default" | "secondary" | "destructive" | "outline" | "success" | "warning" => {
    switch (category) {
      case "payment": return "success";
      case "sms": return "secondary";
      case "email": return "secondary";
      case "storage": return "warning";
      case "auth": return "outline";
      default: return "outline";
    }
  };

  const formatStatus = (status: IntegrationHealth["status"]) =>
    status === "not_configured" ? "not configured" : status;

  const operationalCount = list.filter(i => i.status === "operational").length;
  const degradedCount = list.filter(i => i.status === "degraded").length;
  const downCount = list.filter(i => i.status === "down").length;
  const notConfiguredCount = list.filter(i => i.status === "not_configured").length;

  if (isLoading) {
    return (
      <DashboardLayout>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
          <CircularProgress size={32} />
        </Box>
      </DashboardLayout>
    );
  }

  if (error) {
    return (
      <ErrorState
        error={error}
        title="Failed to probe integrations"
        message="Please try again or contact support."
        retry={() => { void refetch(); /* TanStack refetch/invalidate resolves instead of rejecting by default */ }}
      />
    );
  }

  return (
    <DashboardLayout>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Integration Status</Box>
            <Box component="p" sx={{ color: 'text.secondary' }}>
              Live health probe of third-party integrations
            </Box>
          </div>
          <Button onClick={() => { void refetch(); /* TanStack refetch/invalidate resolves instead of rejecting by default */ }} disabled={isFetching}>
            {isFetching ? <CircularProgress size={16} sx={{ mr: 1 }} /> : <RefreshIcon sx={{ height: 16, width: 16, mr: 1 }} />}
            Check All
          </Button>
        </Box>

        {/* Overall Status */}
        <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
          <Card>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Operational</CardTitle>
              <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{operationalCount}</Box>
            </CardContent>
          </Card>
          <Card>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Degraded</CardTitle>
              <WarningIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'yellow.600' }}>{degradedCount}</Box>
            </CardContent>
          </Card>
          <Card>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Down</CardTitle>
              <ErrorIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'red.600' }}>{downCount}</Box>
            </CardContent>
          </Card>
          <Card>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Not Configured</CardTitle>
              <ApiIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{notConfiguredCount}</Box>
            </CardContent>
          </Card>
        </Box>

        {/* Integration Table */}
        <Card>
          <CardHeader>
            <CardTitle>Integrations</CardTitle>
            <CardDescription>Health derived from live signals</CardDescription>
          </CardHeader>
          <CardContent>
            {list.length === 0 ? (
              <Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>
                <ApiIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.3 }} />
                <Box component="p">No integrations to report</Box>
              </Box>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Integration</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Response Time</TableHead>
                    <TableHead>Last Checked</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {list.map((integration) => (
                    <TableRow key={integration.id}>
                      <TableCell>
                        <div>
                          <Box sx={{ fontWeight: 500, display: 'flex', alignItems: 'center', gap: 1 }}>
                            {getStatusIcon(integration.status)}
                            {integration.name}
                          </Box>
                          <Box sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>{integration.description}</Box>
                          {integration.last_error && (
                            <Box sx={{ fontSize: '0.75rem', color: 'red.600', mt: 0.5 }}>{integration.last_error}</Box>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant={getCategoryColor(integration.category)}>
                          {integration.category}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant={getStatusColor(integration.status)}>
                          {formatStatus(integration.status)}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {integration.response_time_ms != null ? (
                          <Box component="span" sx={{ color: integration.response_time_ms > 500 ? 'warning.main' : 'inherit' }}>
                            {integration.response_time_ms}ms
                          </Box>
                        ) : (
                          <Box component="span" sx={{ color: 'text.secondary' }}>N/A</Box>
                        )}
                      </TableCell>
                      <TableCell sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                        {formatDistanceToNow(new Date(integration.last_checked_at), { addSuffix: true })}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </Box>
    </DashboardLayout>
  );
}
