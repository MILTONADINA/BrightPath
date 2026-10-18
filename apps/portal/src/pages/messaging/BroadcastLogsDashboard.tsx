/**
 * Broadcast Logs Dashboard
 * View and manage communication broadcasts
 */

import CampaignIcon from "@mui/icons-material/Campaign";
import { ErrorState } from "@/components/shared/ErrorState";
import SendIcon from "@mui/icons-material/Send";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ErrorIcon from "@mui/icons-material/Error";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { useBroadcastLogs } from "@/hooks/useBroadcastLogs";
import { format } from "date-fns";

import Box from "@mui/material/Box";

interface BroadcastLog { id: string; subject: string; broadcast_type: string; channels?: string[]; recipient_count: number; sent_count: number; delivered_count: number; failed_count: number; created_at: string }
const BROADCAST_WINDOW = 50;

export default function BroadcastLogsDashboard() {

  const { logs, isLoading, error, refetch } = useBroadcastLogs();

  if (isLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress size={32} sx={{ color: 'primary.main' }} /></Box>;
  }

  // INV-TRUTH-001: a rejected log read remains distinct from and retryable before zero KPIs.
  if (error) {
    return (
      <ErrorState
        error={error}
        title="Failed to load"
        message="Please try again or contact support."
        retry={() => { void refetch(); }}
      />
    );
  }
  const typedLogs = (logs || []) as BroadcastLog[];
  // INV-TRUTH-004: the endpoint returns only its newest capped window; the
  // derived sums and counts must say so rather than claim tenant-wide totals.
  const totalSent = typedLogs.reduce((s, l) => s + l.sent_count, 0);
  const totalDelivered = typedLogs.reduce((s, l) => s + l.delivered_count, 0);
  const totalFailed = typedLogs.reduce((s, l) => s + l.failed_count, 0);

  const typeColors: Record<string, "default" | "secondary" | "destructive" | "outline" | "success" | "warning"> = { single_tenant: "secondary", multi_tenant: "secondary", organization_wide: "success" };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Broadcast Logs" description="View communication broadcasts" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Broadcasts loaded ({BROADCAST_WINDOW} maximum)</CardTitle>
            <CampaignIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{typedLogs.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Sent ({BROADCAST_WINDOW} most recent broadcasts)</CardTitle>
            <SendIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{totalSent.toLocaleString()}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Delivered ({BROADCAST_WINDOW} most recent broadcasts)</CardTitle>
            <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{totalDelivered.toLocaleString()}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Failed ({BROADCAST_WINDOW} most recent broadcasts)</CardTitle>
            <ErrorIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'red.600' }}>{totalFailed.toLocaleString()}</Box></CardContent>
        </Card>
      </Box>

      <Card>
        <CardHeader><CardTitle>Broadcast History</CardTitle><CardDescription>Showing {Math.min(typedLogs.length, 15)} rows from {typedLogs.length} loaded broadcasts ({BROADCAST_WINDOW} maximum)</CardDescription></CardHeader>
        <CardContent>
          {typedLogs.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Subject</TableHead><TableHead>Type</TableHead><TableHead>Channels</TableHead><TableHead sx={{ textAlign: 'center' }}>Delivery</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedLogs.slice(0, 15).map((l) => {
                  const deliveryRate = l.recipient_count > 0 ? (l.delivered_count / l.recipient_count) * 100 : 0;
                  return (
                    <TableRow key={l.id}>
                      <TableCell>{format(new Date(l.created_at), "MMM d, h:mm a")}</TableCell>
                      <TableCell sx={{ fontWeight: 500, maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{l.subject}</TableCell>
                      <TableCell><Badge variant={typeColors[l.broadcast_type] || "outline"}>{l.broadcast_type}</Badge></TableCell>
                      <TableCell>{l.channels?.join(", ") || "-"}</TableCell>
                      <TableCell sx={{ textAlign: 'center' }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          <Progress value={deliveryRate} sx={{ height: 8, width: 64 }} />
                          <Box component="span" sx={{ fontSize: '0.75rem' }}>{l.delivered_count}/{l.recipient_count}</Box>
                        </Box>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><CampaignIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No broadcasts</p></Box>)}
        </CardContent>
      </Card>
    </Box>
  );
}
