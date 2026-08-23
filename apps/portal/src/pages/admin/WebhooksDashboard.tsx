/**
 * Webhooks Dashboard
 * View and manage webhook endpoints and deliveries
 */

import WebhookIcon from "@mui/icons-material/Webhook";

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

import Box from "@mui/material/Box";
import { ErrorState } from "@/components/shared/ErrorState";

interface WebhookEndpoint { id: string; name: string; url: string; events?: string[]; is_active: boolean; created_at: string }
interface WebhookDelivery { id: string; event_type: string; status: string; response_code?: number; attempts: number; created_at: string }

export default function WebhooksDashboard() {
  const { webhooks, isLoading, error: webhooksError, refetch: refetchWebhooks, updateWebhook } = useWebhooks();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const { deliveries, isLoading: deliveriesLoading, error: deliveriesError, refetch: refetchDeliveries } = useWebhookDeliveries(selectedId || "");

  if (isLoading || (selectedId && deliveriesLoading)) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress size={32} sx={{ color: 'primary.main' }} /></Box>;
  }

  const error = webhooksError || (selectedId ? deliveriesError : null);
  // INV-TRUTH-001: webhook/delivery outages must not render zero endpoints or successful/failed counts.
  if (error) return <ErrorState error={error} retry={() => { void Promise.all([refetchWebhooks(), ...(selectedId ? [refetchDeliveries()] : [])]); }} />;


  const typedWebhooks = (webhooks || []) as WebhookEndpoint[];
  const typedDeliveries = (deliveries || []) as WebhookDelivery[];
  const active = typedWebhooks.filter(w => w.is_active);
  const successDeliveries = typedDeliveries.filter(d => d.status === "success");
  const failedDeliveries = typedDeliveries.filter(d => d.status === "failed");

  const statusColors: Record<string, "default" | "secondary" | "destructive" | "outline" | "success" | "warning"> = { pending: "warning", success: "success", failed: "destructive", retrying: "warning" };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Webhooks" description="View and manage webhook endpoints" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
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
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Successful</CardTitle>
            <SendIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'blue.600' }}>{successDeliveries.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Failed</CardTitle>
            <ErrorIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'red.600' }}>{failedDeliveries.length}</Box></CardContent>
        </Card>
      </Box>

      <Card>
        <CardHeader><CardTitle>Webhook Endpoints</CardTitle><CardDescription>{typedWebhooks.length} endpoints</CardDescription></CardHeader>
        <CardContent>
          {typedWebhooks.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>URL</TableHead><TableHead>Events</TableHead><TableHead sx={{ textAlign: 'center' }}>Active</TableHead><TableHead sx={{ textAlign: 'center' }}>Actions</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedWebhooks.map((w) => (
                  <TableRow key={w.id}>
                    <TableCell sx={{ fontWeight: 500 }}>{w.name}</TableCell>
                    <TableCell sx={{ maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{w.url}</TableCell>
                    <TableCell>{w.events?.length || 0} events</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>
                      <Switch checked={w.is_active} onCheckedChange={(v) => updateWebhook({ id: w.id, is_active: v })} />
                    </TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>
                      <Button size="sm" variant="outline" onClick={() => setSelectedId(w.id)}>Deliveries</Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><WebhookIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No webhooks</p></Box>)}
        </CardContent>
      </Card>

      {selectedId && (
        <Card>
          <CardHeader><CardTitle>Recent Deliveries</CardTitle><CardDescription>{typedDeliveries.length} deliveries</CardDescription></CardHeader>
          <CardContent>
            {deliveriesLoading ? (<Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}><CircularProgress /></Box>) : typedDeliveries.length > 0 ? (
              <Table>
                <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Event</TableHead><TableHead sx={{ textAlign: 'center' }}>Status</TableHead><TableHead sx={{ textAlign: 'center' }}>Response</TableHead><TableHead sx={{ textAlign: 'center' }}>Attempts</TableHead></TableRow></TableHeader>
                <TableBody>
                  {typedDeliveries.slice(0, 10).map((d) => (
                    <TableRow key={d.id}>
                      <TableCell>{format(new Date(d.created_at), "MMM d, h:mm a")}</TableCell>
                      <TableCell>{d.event_type}</TableCell>
                      <TableCell sx={{ textAlign: 'center' }}><Badge variant={statusColors[d.status]}>{d.status}</Badge></TableCell>
                      <TableCell sx={{ textAlign: 'center' }}>{d.response_code || "-"}</TableCell>
                      <TableCell sx={{ textAlign: 'center' }}>{d.attempts}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (<Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>No deliveries</Box>)}
          </CardContent>
        </Card>
      )}
    </Box>
  );
}
