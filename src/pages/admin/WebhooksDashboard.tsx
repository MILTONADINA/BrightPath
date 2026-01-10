/**
 * Webhooks Dashboard
 * View and manage webhook endpoints and deliveries
 */

import WebhookIcon from "@mui/icons-material/Webhook";
import { ErrorState } from "@/components/shared/ErrorState";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ErrorIcon from "@mui/icons-material/Error";
import SendIcon from "@mui/icons-material/Send";
import CircularProgress from "@mui/material/CircularProgress";
import { useState } from "react";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { useWebhooks, useWebhookDeliveries } from "@/hooks/useWebhooks";
import { format } from "date-fns";
import { useTranslation } from "react-i18next";

interface WebhookEndpoint { id: string; name: string; url: string; events?: string[]; is_active: boolean; created_at: string }
interface WebhookDelivery { id: string; event_type: string; status: string; response_code?: number; attempts: number; created_at: string }

export default function WebhooksDashboard() {
  const { t } = useTranslation('pages');
  const { webhooks, isLoading, updateWebhook } = useWebhooks();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const { deliveries, isLoading: deliveriesLoading } = useWebhookDeliveries(selectedId || "");

  if (isLoading) {
    return <div className="flex items-center justify-center min-h-[400px]"><CircularProgress className="h-8 w-8 animate-spin text-primary" /></div>;
  }


  const typedWebhooks = (webhooks || []) as WebhookEndpoint[];
  const typedDeliveries = (deliveries || []) as WebhookDelivery[];
  const active = typedWebhooks.filter(w => w.is_active);
  const successDeliveries = typedDeliveries.filter(d => d.status === "success");
  const failedDeliveries = typedDeliveries.filter(d => d.status === "failed");

  const statusColors: Record<string, string> = { pending: "bg-yellow-100 text-yellow-800", success: "bg-green-100 text-green-800", failed: "bg-red-100 text-red-800", retrying: "bg-orange-100 text-orange-800" };

  return (
    <div className="space-y-6">
      <PageHeader title="Webhooks" description="View and manage webhook endpoints" />

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Webhooks</CardTitle>
            <WebhookIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{typedWebhooks.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active</CardTitle>
            <CheckCircleIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">{active.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Successful</CardTitle>
            <SendIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-blue-600">{successDeliveries.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Failed</CardTitle>
            <ErrorIcon className="h-4 w-4 text-red-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-red-600">{failedDeliveries.length}</div></CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Webhook Endpoints</CardTitle><CardDescription>{typedWebhooks.length} endpoints</CardDescription></CardHeader>
        <CardContent>
          {typedWebhooks.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>URL</TableHead><TableHead>Events</TableHead><TableHead className="text-center">Active</TableHead><TableHead className="text-center">Actions</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedWebhooks.map((w) => (
                  <TableRow key={w.id}>
                    <TableCell className="font-medium">{w.name}</TableCell>
                    <TableCell className="max-w-[200px] truncate">{w.url}</TableCell>
                    <TableCell>{w.events?.length || 0} events</TableCell>
                    <TableCell className="text-center">
                      <Switch checked={w.is_active} onCheckedChange={(v) => updateWebhook({ id: w.id, is_active: v })} />
                    </TableCell>
                    <TableCell className="text-center">
                      <Button size="sm" variant="outline" onClick={() => setSelectedId(w.id)}>Deliveries</Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<div className="text-center py-12 text-muted-foreground"><WebhookIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No webhooks</p></div>)}
        </CardContent>
      </Card>

      {selectedId && (
        <Card>
          <CardHeader><CardTitle>Recent Deliveries</CardTitle><CardDescription>{typedDeliveries.length} deliveries</CardDescription></CardHeader>
          <CardContent>
            {deliveriesLoading ? (<div className="flex justify-center py-8"><CircularProgress /></div>) : typedDeliveries.length > 0 ? (
              <Table>
                <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Event</TableHead><TableHead className="text-center">Status</TableHead><TableHead className="text-center">Response</TableHead><TableHead className="text-center">Attempts</TableHead></TableRow></TableHeader>
                <TableBody>
                  {typedDeliveries.slice(0, 10).map((d) => (
                    <TableRow key={d.id}>
                      <TableCell>{format(new Date(d.created_at), "MMM d, h:mm a")}</TableCell>
                      <TableCell>{d.event_type}</TableCell>
                      <TableCell className="text-center"><Badge className={statusColors[d.status] || ""}>{d.status}</Badge></TableCell>
                      <TableCell className="text-center">{d.response_code || "-"}</TableCell>
                      <TableCell className="text-center">{d.attempts}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (<div className="text-center py-8 text-muted-foreground">No deliveries</div>)}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
