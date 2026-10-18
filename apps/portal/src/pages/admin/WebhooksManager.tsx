/**
 * Webhooks Manager
 * Configure and manage webhook endpoints
 */

import WebhookIcon from "@mui/icons-material/Webhook";

import CheckCircleIcon from "@mui/icons-material/CheckCircle";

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

import Box from "@mui/material/Box";
import { ErrorState } from "@/components/shared/ErrorState";

interface Webhook { id: string; name: string; url: string; events: string[]; is_active: boolean; created_at: string; }
interface Delivery { id: string; event_type: string; status: string; response_code?: number; attempts: number; created_at: string; }

export default function WebhooksManager() {
  const { webhooks, isLoading, error: webhooksError, refetch: refetchWebhooks, updateWebhook } = useWebhooks();
  const [selectedWebhook, setSelectedWebhook] = useState<string>("");
  const { deliveries, isLoading: deliveriesLoading, error: deliveriesError, refetch: refetchDeliveries } = useWebhookDeliveries(selectedWebhook);

  if (isLoading || (selectedWebhook && deliveriesLoading)) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress size={32} sx={{ color: 'primary.main' }} /></Box>;
  }

  const error = webhooksError || (selectedWebhook ? deliveriesError : null);
  // INV-TRUTH-001: failed webhook/delivery reads must not become zero configuration or history facts.
  if (error) return <ErrorState error={error} retry={() => { void Promise.all([refetchWebhooks(), ...(selectedWebhook ? [refetchDeliveries()] : [])]); }} />;

  const typedWebhooks = (webhooks || []) as Webhook[];
  const typedDeliveries = (deliveries || []) as Delivery[];
  const active = typedWebhooks.filter(w => w.is_active);

  const statusColors: Record<string, "default" | "secondary" | "destructive" | "outline" | "success" | "warning"> = { success: "success", pending: "warning", failed: "destructive", retrying: "warning" };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Webhooks" description="Configure and manage webhook endpoints" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Webhooks</CardTitle>
            <WebhookIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{typedWebhooks.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Active</CardTitle>
            <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{active.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Recent Deliveries</CardTitle>
            <HistoryIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{typedDeliveries.length}</Box></CardContent>
        </Card>
      </Box>

      <Card>
        <CardHeader><CardTitle>Webhook Endpoints</CardTitle><CardDescription>{typedWebhooks.length} configured</CardDescription></CardHeader>
        <CardContent>
          {typedWebhooks.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>URL</TableHead><TableHead>Events</TableHead><TableHead sx={{ textAlign: 'center' }}>Active</TableHead><TableHead>Created</TableHead><TableHead sx={{ textAlign: 'right' }}>Actions</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedWebhooks.map((wh) => (
                  <TableRow key={wh.id}>
                    <TableCell sx={{ fontWeight: 500 }}>{wh.name}</TableCell>
                    <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.875rem', maxWidth: 'xs', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{wh.url}</TableCell>
                    <TableCell><Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>{wh.events?.slice(0, 2).map(e => <Badge key={e} variant="outline" sx={{ fontSize: '0.75rem' }}>{e}</Badge>)}{wh.events?.length > 2 && <Badge variant="outline" sx={{ fontSize: '0.75rem' }}>+{wh.events.length - 2}</Badge>}</Box></TableCell>
                    <TableCell sx={{ textAlign: 'center' }}><Switch checked={wh.is_active} onCheckedChange={(checked) => updateWebhook({ id: wh.id, is_active: checked })} /></TableCell>
                    <TableCell>{format(new Date(wh.created_at), "MMM d, yyyy")}</TableCell>
                    <TableCell sx={{ textAlign: 'right' }}><Button size="sm" variant="outline" onClick={() => setSelectedWebhook(wh.id)}>View Logs</Button></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><WebhookIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No webhooks configured</p></Box>)}
        </CardContent>
      </Card>

      {selectedWebhook && typedDeliveries.length > 0 && (
        <Card>
          <CardHeader><CardTitle>Delivery History</CardTitle><CardDescription>Last 50 deliveries</CardDescription></CardHeader>
          <CardContent>
            <Table>
              <TableHeader><TableRow><TableHead>Event</TableHead><TableHead sx={{ textAlign: 'center' }}>Status</TableHead><TableHead sx={{ textAlign: 'center' }}>Response</TableHead><TableHead sx={{ textAlign: 'center' }}>Attempts</TableHead><TableHead>Time</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedDeliveries.slice(0, 20).map((del) => (
                  <TableRow key={del.id}>
                    <TableCell><Badge variant="outline">{del.event_type}</Badge></TableCell>
                    <TableCell sx={{ textAlign: 'center' }}><Badge variant={statusColors[del.status]}>{del.status}</Badge></TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>{del.response_code ? <Badge variant="outline">{del.response_code}</Badge> : "-"}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>{del.attempts}</TableCell>
                    <TableCell>{format(new Date(del.created_at), "MMM d, HH:mm")}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </Box>
  );
}
