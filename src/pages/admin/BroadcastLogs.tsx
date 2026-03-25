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
import { useTranslation } from "react-i18next";
import Box from "@mui/material/Box";

const broadcastTypeLabels: Record<string, string> = {
  single_tenant: "Single School",
  multi_tenant: "Multiple Schools",
  organization_wide: "Organization",
};

const channelColors: Record<string, string> = {
  email: "bg-blue-100 text-blue-800",
  sms: "bg-green-100 text-green-800",
  push: "bg-purple-100 text-purple-800",
  whatsapp: "bg-emerald-100 text-emerald-800",
};

export default function BroadcastLogs() {
  const { t } = useTranslation('pages');
  const { logs, isLoading, error } = useBroadcastLogs();

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
        <CircularProgress sx={{ height: 32, width: 32, animation: 'spin 1s linear infinite', color: 'primary.main' }} />
      </Box>
    );
  }


  // Error state
  if (error) {
    return (
      <ErrorState
        error={error}
        title="Failed to load"
        message="Please try again or contact support."
      />
    );
  }
  const totalSent = logs?.reduce((sum, log) => sum + log.sent_count, 0) || 0;
  const totalDelivered = logs?.reduce((sum, log) => sum + log.delivered_count, 0) || 0;
  const totalFailed = logs?.reduce((sum, log) => sum + log.failed_count, 0) || 0;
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
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Broadcasts</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{logs?.length || 0}</Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'primary.main' }}>Messages Sent</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'blue.600' }}>{totalSent.toLocaleString()}</Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'success.main' }}>Delivered</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>
              {totalDelivered.toLocaleString()}
            </Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'secondary.main' }}>Delivery Rate</CardTitle>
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
          <CardDescription>Recent communication broadcasts and their delivery status</CardDescription>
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
                            className={channelColors[channel] || "bg-gray-100 text-gray-800"}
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
