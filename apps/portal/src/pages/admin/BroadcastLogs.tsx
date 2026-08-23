/**
 * Broadcast Logs
 * Track and manage communication broadcasts
 */

import SendIcon from "@mui/icons-material/Send";
import { ErrorState } from "@/components/shared/ErrorState";
import MarkEmailReadIcon from "@mui/icons-material/MarkEmailRead";
import ErrorOutlineIcon from "@mui/icons-material/ErrorOutline";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useBroadcastLogs } from "@/hooks/useBroadcastLogs";
import { format } from "date-fns";

import Box from "@mui/material/Box";

const broadcastTypeLabels: Record<string, string> = {
  single_tenant: "Single School",
  multi_tenant: "Multiple Schools",
  organization_wide: "Organization",
};

const channelColors: Record<string, { bgcolor: string; color: string }> = {
  email: { bgcolor: 'info.light', color: 'info.dark' },
  sms: { bgcolor: 'success.light', color: 'success.dark' },
  push: { bgcolor: 'secondary.light', color: 'secondary.dark' },
  whatsapp: { bgcolor: 'success.light', color: 'success.dark' },
};
const BROADCAST_WINDOW = 50;

export default function BroadcastLogs() {

  const { logs, isLoading, error, refetch } = useBroadcastLogs();

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
        <CircularProgress size={32} sx={{ color: 'primary.main' }} />
      </Box>
    );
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
  // INV-TRUTH-004 / INV-VERIFY-013: the backend caps this newest-first page;
  // sums and delivery rate describe that window, never the complete tenant log.
  const totalSent = logs?.reduce((sum, log) => sum + log.sent_count, 0) || 0;
  const totalDelivered = logs?.reduce((sum, log) => sum + log.delivered_count, 0) || 0;
  const deliveryRate = totalSent > 0 ? Math.round((totalDelivered / totalSent) * 100) : 0;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader
        title="Broadcast Logs"
        description="Track communication broadcast history and delivery metrics"
      />

      {/* Summary Stats */}
      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Broadcasts loaded ({BROADCAST_WINDOW} maximum)</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{logs?.length || 0}</Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'primary.main' }}>Sent ({BROADCAST_WINDOW} most recent broadcasts)</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'blue.600' }}>{totalSent.toLocaleString()}</Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'success.main' }}>Delivered ({BROADCAST_WINDOW} most recent broadcasts)</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>
              {totalDelivered.toLocaleString()}
            </Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'secondary.main' }}>Delivery rate ({BROADCAST_WINDOW} most recent broadcasts)</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{deliveryRate}%</Box>
          </CardContent>
        </Card>
      </Box>

      {/* Logs Table */}
      <Card>
        <CardHeader>
          <CardTitle>Broadcast History</CardTitle>
          <CardDescription>{logs?.length ?? 0} most recent broadcasts shown ({BROADCAST_WINDOW} maximum)</CardDescription>
        </CardHeader>
        <CardContent>
          {logs && logs.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Subject</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Channels</TableHead>
                  <TableHead sx={{ textAlign: 'center' }}>Recipients</TableHead>
                  <TableHead sx={{ textAlign: 'center' }}>Sent</TableHead>
                  <TableHead sx={{ textAlign: 'center' }}>Delivered</TableHead>
                  <TableHead sx={{ textAlign: 'center' }}>Failed</TableHead>
                  <TableHead>Sent At</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {logs.map((log) => (
                  <TableRow key={log.id}>
                    <TableCell sx={{ fontWeight: 500, maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {log.subject}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">
                        {broadcastTypeLabels[log.broadcast_type] || log.broadcast_type}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Box sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap' }}>
                        {log.channels?.map((channel) => (
                          <Badge
                            key={channel}
                            sx={channelColors[channel] ?? { bgcolor: 'grey.100', color: 'grey.800' }}
                          >
                            {channel}
                          </Badge>
                        ))}
                      </Box>
                    </TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>{log.recipient_count}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>
                      <Box component="span" sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 0.5 }}>
                        <SendIcon sx={{ height: 12, width: 12, color: 'primary.main' }} />
                        {log.sent_count}
                      </Box>
                    </TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>
                      <Box component="span" sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 0.5 }}>
                        <MarkEmailReadIcon sx={{ height: 12, width: 12, color: 'success.main' }} />
                        {log.delivered_count}
                      </Box>
                    </TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>
                      {log.failed_count > 0 ? (
                        <Box component="span" sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 0.5, color: 'error.main' }}>
                          <ErrorOutlineIcon sx={{ height: 12, width: 12 }} />
                          {log.failed_count}
                        </Box>
                      ) : (
                        "-"
                      )}
                    </TableCell>
                    <TableCell>
                      {log.sent_at
                        ? format(new Date(log.sent_at), "MMM d, yyyy h:mm a")
                        : "Pending"}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>
              <SendIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} />
              <p>No broadcasts yet</p>
              <Box component="p" sx={{ fontSize: '0.875rem', mt: 1 }}>
                Communication broadcasts from templates will appear here
              </Box>
            </Box>
          )}
        </CardContent>
      </Card>
    </Box>
  );
}
