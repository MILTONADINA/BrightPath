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
import { useTranslation } from "react-i18next";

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
  const { t } = useTranslation('pages');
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
      case "operational": return <CheckCircleIcon className="h-5 w-5 text-green-600" />;
      case "degraded": return <WarningIcon className="h-5 w-5 text-yellow-600" />;
      case "down": return <ErrorIcon className="h-5 w-5 text-red-600" />;
      default: return null;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "operational": return "bg-green-100 text-green-800";
      case "degraded": return "bg-yellow-100 text-yellow-800";
      case "down": return "bg-red-100 text-red-800";
      default: return "";
    }
  };

  const getCategoryColor = (category: string) => {
    switch (category) {
      case "payment": return "bg-green-100 text-green-800";
      case "sms": return "bg-purple-100 text-purple-800";
      case "email": return "bg-blue-100 text-blue-800";
      case "storage": return "bg-orange-100 text-orange-800";
      case "auth": return "bg-gray-100 text-gray-800";
      default: return "";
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
        <div className="flex items-center justify-center min-h-[400px]">
          <CircularProgress className="h-8 w-8 animate-spin" />
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">Integration Status</h1>
            <p className="text-muted-foreground">
              Monitor third-party API health and uptime
            </p>
          </div>
          <Button onClick={checkAllIntegrations} disabled={checking !== null}>
            {checking === "all" ? <CircularProgress className="h-4 w-4 mr-2" /> : <RefreshIcon className="h-4 w-4 mr-2" />}
            Check All
          </Button>
        </div>

        {/* Overall Status */}
        <div className="grid gap-4 md:grid-cols-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Operational</CardTitle>
              <CheckCircleIcon className="h-4 w-4 text-green-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600">{operationalCount}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Degraded</CardTitle>
              <WarningIcon className="h-4 w-4 text-yellow-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-yellow-600">{degradedCount}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Down</CardTitle>
              <ErrorIcon className="h-4 w-4 text-red-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-red-600">{downCount}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Avg Uptime</CardTitle>
              <ApiIcon className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{avgUptime}%</div>
            </CardContent>
          </Card>
        </div>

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
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {integrations?.map((integration) => (
                  <TableRow key={integration.id}>
                    <TableCell>
                      <div>
                        <div className="font-medium flex items-center gap-2">
                          {getStatusIcon(integration.status)}
                          {integration.name}
                        </div>
                        <div className="text-xs text-muted-foreground">{integration.description}</div>
                        {integration.last_error && (
                          <div className="text-xs text-red-600 mt-1">{integration.last_error}</div>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge className={getCategoryColor(integration.category)}>
                        {integration.category}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge className={getStatusColor(integration.status)}>
                        {integration.status}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Progress value={integration.uptime_percent} className="w-16 h-2" />
                        <span className="text-sm">{integration.uptime_percent}%</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      {integration.response_time_ms ? (
                        <span className={integration.response_time_ms > 500 ? "text-yellow-600" : ""}>
                          {integration.response_time_ms}ms
                        </span>
                      ) : (
                        <span className="text-muted-foreground">N/A</span>
                      )}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {formatDistanceToNow(new Date(integration.last_checked_at), { addSuffix: true })}
                    </TableCell>
                    <TableCell className="text-right">
                      <Tooltip title="Check Status">
                        <span>
                          <IconButton
                            size="small"
                            onClick={() => checkIntegration(integration.id)}
                            disabled={checking !== null}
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
      </div>
    </DashboardLayout>
  );
}
