/**
 * Webhooks Manager
 * Configure and manage webhook endpoints
 */

import WebhookIcon from "@mui/icons-material/Webhook";
import { ErrorState } from "@/components/shared/ErrorState";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ErrorIcon from "@mui/icons-material/Error";
import HistoryIcon from "@mui/icons-material/History";
import { useState } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { useWebhooks, useWebhookDeliveries } from "@/hooks/useWebhooks";
import { format } from "date-fns";
import { useTranslation } from "react-i18next";

interface Webhook { id: string; name: string; url: string; events: string[]; is_active: boolean; created_at: string; }
interface Delivery { id: string; event_type: string; status: string; response_code?: number; attempts: number; created_at: string; }

export default function WebhooksManager() {
  const { t } = useTranslation('pages');
  const { webhooks, isLoading, updateWebhook } = useWebhooks();
  const [selectedWebhook, setSelectedWebhook] = useState<string>("");
  const { deliveries } = useWebhookDeliveries(selectedWebhook);

  if (isLoading) {
    return <div className="flex items-center justify-center min-h-[400px]"><CircularProgress className="h-8 w-8 animate-spin text-primary" /></div>;
  }

  const typedWebhooks = (webhooks || []) as Webhook[];
  const typedDeliveries = (deliveries || []) as Delivery[];
  const active = typedWebhooks.filter(w => w.is_active);

  const statusColors: Record<string, string> = { success: "bg-green-100 text-green-800", pending: "bg-yellow-100 text-yellow-800", failed: "bg-red-100 text-red-800", retrying: "bg-orange-100 text-orange-800" };

  return (
    <div className="space-y-6">
      <PageHeader title="Webhooks" description="Configure and manage webhook endpoints" />

      <div className="grid gap-4 md:grid-cols-3">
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
            <CardTitle className="text-sm font-medium">Recent Deliveries</CardTitle>
            <HistoryIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-purple-600">{typedDeliveries.length}</div></CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Webhook Endpoints</CardTitle><CardDescription>{typedWebhooks.length} configured</CardDescription></CardHeader>
        <CardContent>
          {typedWebhooks.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>URL</TableHead><TableHead>Events</TableHead><TableHead className="text-center">Active</TableHead><TableHead>Created</TableHead><TableHead className="text-right">Actions</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedWebhooks.map((wh) => (
                  <TableRow key={wh.id}>
                    <TableCell className="font-medium">{wh.name}</TableCell>
                    <TableCell className="font-mono text-sm max-w-xs truncate">{wh.url}</TableCell>
                    <TableCell><div className="flex flex-wrap gap-1">{wh.events?.slice(0, 2).map(e => <Badge key={e} variant="outline" className="text-xs">{e}</Badge>)}{wh.events?.length > 2 && <Badge variant="outline" className="text-xs">+{wh.events.length - 2}</Badge>}</div></TableCell>
                    <TableCell className="text-center"><Switch checked={wh.is_active} onCheckedChange={(checked) => updateWebhook({ id: wh.id, is_active: checked })} /></TableCell>
                    <TableCell>{format(new Date(wh.created_at), "MMM d, yyyy")}</TableCell>
                    <TableCell className="text-right"><Button size="sm" variant="outline" onClick={() => setSelectedWebhook(wh.id)}>View Logs</Button></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<div className="text-center py-12 text-muted-foreground"><WebhookIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No webhooks configured</p></div>)}
        </CardContent>
      </Card>

      {selectedWebhook && typedDeliveries.length > 0 && (
        <Card>
          <CardHeader><CardTitle>Delivery History</CardTitle><CardDescription>Last 50 deliveries</CardDescription></CardHeader>
          <CardContent>
            <Table>
              <TableHeader><TableRow><TableHead>Event</TableHead><TableHead className="text-center">Status</TableHead><TableHead className="text-center">Response</TableHead><TableHead className="text-center">Attempts</TableHead><TableHead>Time</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedDeliveries.slice(0, 20).map((del) => (
                  <TableRow key={del.id}>
                    <TableCell><Badge variant="outline">{del.event_type}</Badge></TableCell>
                    <TableCell className="text-center"><Badge className={statusColors[del.status] || ""}>{del.status}</Badge></TableCell>
                    <TableCell className="text-center">{del.response_code ? <Badge variant="outline">{del.response_code}</Badge> : "-"}</TableCell>
                    <TableCell className="text-center">{del.attempts}</TableCell>
                    <TableCell>{format(new Date(del.created_at), "MMM d, HH:mm")}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
