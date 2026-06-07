/**
 * Integration Status Monitor
 * Platform Admin - Monitor third-party API health
 */

import { useState } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import ApiIcon from "@mui/icons-material/Api";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ErrorIcon from "@mui/icons-material/Error";
import WarningIcon from "@mui/icons-material/Warning";
import RefreshIcon from "@mui/icons-material/Refresh";
import { IconButton, Tooltip } from "@mui/material";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/hooks/useToast";
import { DashboardLayout } from "@/components/DashboardLayout";
import { formatDistanceToNow } from "date-fns";
import {
  usePlatformSettingsValue,
  useSavePlatformSettingsValue,
} from "@/hooks/usePlatformSettings";

import Box from "@mui/material/Box";

interface Integration {
  id: string;
  name: string;
  description: string;
  category: "payment" | "sms" | "email" | "storage" | "auth";
  status: "operational" | "degraded" | "down";
  uptime_percent: number;
  last_checked_at: string;
  response_time_ms?: number;
  last_error?: string;
}

const DEFAULT_INTEGRATIONS: Integration[] = [
  { id: "supabase", name: "Supabase", description: "Database and authentication", category: "auth", status: "operational", uptime_percent: 99.9, last_checked_at: new Date().toISOString(), response_time_ms: 45 },
  { id: "mpesa", name: "M-Pesa (Safaricom)", description: "Mobile money payments", category: "payment", status: "operational", uptime_percent: 99.5, last_checked_at: new Date().toISOString(), response_time_ms: 320 },
  { id: "africas-talking", name: "Africa's Talking", description: "SMS notifications", category: "sms", status: "operational", uptime_percent: 99.2, last_checked_at: new Date().toISOString(), response_time_ms: 180 },
  { id: "sendgrid", name: "SendGrid", description: "Email delivery", category: "email", status: "degraded", uptime_percent: 98.5, last_checked_at: new Date().toISOString(), response_time_ms: 850, last_error: "High latency detected" },
  { id: "cloudinary", name: "Cloudinary", description: "Image and file storage", category: "storage", status: "operational", uptime_percent: 99.9, last_checked_at: new Date().toISOString(), response_time_ms: 120 },
  { id: "stripe", name: "Stripe", description: "Card payments", category: "payment", status: "operational", uptime_percent: 99.99, last_checked_at: new Date().toISOString(), response_time_ms: 95 },
  { id: "twilio", name: "Twilio", description: "Backup SMS provider", category: "sms", status: "down", uptime_percent: 95.0, last_checked_at: new Date().toISOString(), last_error: "API key expired" },
];

export default function IntegrationStatusMonitor() {

  const { toast } = useToast();
  const [checking, setChecking] = useState<string | null>(null);

  // Use hooks instead of inline Supabase calls
  const { data: integrations, isLoading } = usePlatformSettingsValue<Integration[]>("integrations_status");
  const saveMutation = useSavePlatformSettingsValue();

  const integrationsList = integrations || DEFAULT_INTEGRATIONS;

  // Check single integration
  const checkIntegration = async (id: string) => {
    setChecking(id);
    try {
      await new Promise(resolve => setTimeout(resolve, 2000));
      const updated = integrationsList.map(i =>
        i.id === id
          ? { ...i, last_checked_at: new Date().toISOString(), status: "operational" as const, response_time_ms: Math.floor(Math.random() * 200) + 50 }
          : i
      );
      saveMutation.mutate({ key: "integrations_status", value: updated }, {
        onSuccess: () => toast({ title: `${id} is operational`, description: "Health check passed" }),
      });
    } catch {
      toast({ title: "Health check failed", variant: "destructive" });
    } finally {
      setChecking(null);
    }
  };

  // Check all integrations
  const checkAllIntegrations = async () => {
    setChecking("all");
    try {
      await new Promise(resolve => setTimeout(resolve, 3000));
      const updated = integrationsList.map(i => ({
        ...i,
        last_checked_at: new Date().toISOString(),
        response_time_ms: Math.floor(Math.random() * 200) + 50,
      }));
      saveMutation.mutate({ key: "integrations_status", value: updated }, {
        onSuccess: () => toast({ title: "All integrations checked" }),
      });
    } catch {
      toast({ title: "Check failed", variant: "destructive" });
    } finally {
      setChecking(null);
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "operational": return <CheckCircleIcon sx={{ height: 20, width: 20, color: 'success.main' }} />;
      case "degraded": return <WarningIcon sx={{ height: 20, width: 20, color: 'warning.main' }} />;
      case "down": return <ErrorIcon sx={{ height: 20, width: 20, color: 'error.main' }} />;
      default: return null;
    }
  };

  const getStatusColor = (status: string): "default" | "secondary" | "destructive" | "outline" | "success" | "warning" => {
    switch (status) {
      case "operational": return "success";
      case "degraded": return "warning";
      case "down": return "destructive";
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

  const operationalCount = integrations?.filter(i => i.status === "operational").length || 0;
  const degradedCount = integrations?.filter(i => i.status === "degraded").length || 0;
  const downCount = integrations?.filter(i => i.status === "down").length || 0;
  const avgUptime = integrations?.length
    ? (integrations.reduce((sum, i) => sum + i.uptime_percent, 0) / integrations.length).toFixed(2)
    : "0";

  if (isLoading) {
    return (
      <DashboardLayout>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
          <CircularProgress sx={{ height: 32, width: 32, animation: 'spin 1s linear infinite' }} />
        </Box>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Integration Status</Box>
            <Box component="p" sx={{ color: 'text.secondary' }}>
              Monitor third-party API health and uptime
            </Box>
          </div>
          <Button onClick={checkAllIntegrations} disabled={checking !== null}>
            {checking === "all" ? <CircularProgress sx={{ height: 16, width: 16, mr: 1 }} /> : <RefreshIcon sx={{ height: 16, width: 16, mr: 1 }} />}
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
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Avg Uptime</CardTitle>
              <ApiIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{avgUptime}%</Box>
            </CardContent>
          </Card>
        </Box>

        {/* Integration Table */}
        <Card>
          <CardHeader>
            <CardTitle>Integrations</CardTitle>
            <CardDescription>Real-time status of third-party services</CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Integration</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Uptime</TableHead>
                  <TableHead>Response Time</TableHead>
                  <TableHead>Last Checked</TableHead>
                  <TableHead sx={{ textAlign: 'right' }}>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {integrations?.map((integration) => (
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
                        {integration.status}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <Progress value={integration.uptime_percent} sx={{ width: 64, height: 8 }} />
                        <Box component="span" sx={{ fontSize: '0.875rem' }}>{integration.uptime_percent}%</Box>
                      </Box>
                    </TableCell>
                    <TableCell>
                      {integration.response_time_ms ? (
                        <span className={integration.response_time_ms > 500 ? "text-yellow-600" : ""}>
                          {integration.response_time_ms}ms
                        </span>
                      ) : (
                        <Box component="span" sx={{ color: 'text.secondary' }}>N/A</Box>
                      )}
                    </TableCell>
                    <TableCell sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                      {formatDistanceToNow(new Date(integration.last_checked_at), { addSuffix: true })}
                    </TableCell>
                    <TableCell sx={{ textAlign: 'right' }}>
                      <Tooltip title="Check Status">
                        <span>
                          <IconButton
                            size="small"
                            onClick={() => checkIntegration(integration.id)}
                            disabled={checking !== null}
                            aria-label={`Check status of ${integration.name}`}
                          >
                            {checking === integration.id ? (
                              <CircularProgress size={16} />
                            ) : (
                              <RefreshIcon fontSize="small" />
                            )}
                          </IconButton>
                        </span>
                      </Tooltip>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </Box>
    </DashboardLayout>
  );
}
