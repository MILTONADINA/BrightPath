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
      <div className="flex items-center justify-center min-h-[400px]">
        <CircularProgress className="h-8 w-8 animate-spin text-primary" />
      </div>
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
    <div className="space-y-6">
      <PageHeader
        title="Broadcast Logs"
        description="Track communication broadcast history and delivery metrics"
      />

      {/* Summary Stats */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Total Broadcasts</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{logs?.length || 0}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-blue-600">Messages Sent</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-blue-600">{totalSent.toLocaleString()}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-green-600">Delivered</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">
              {totalDelivered.toLocaleString()}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-purple-600">Delivery Rate</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-purple-600">{deliveryRate}%</div>
          </CardContent>
        </Card>
      </div>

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
                  <TableHead className="text-center">Recipients</TableHead>
                  <TableHead className="text-center">Sent</TableHead>
                  <TableHead className="text-center">Delivered</TableHead>
                  <TableHead className="text-center">Failed</TableHead>
                  <TableHead>Sent At</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {logs.map((log) => (
                  <TableRow key={log.id}>
                    <TableCell className="font-medium max-w-[200px] truncate">
                      {log.subject}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">
                        {broadcastTypeLabels[log.broadcast_type] || log.broadcast_type}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-1 flex-wrap">
                        {log.channels?.map((channel) => (
                          <Badge
                            key={channel}
                            className={channelColors[channel] || "bg-gray-100 text-gray-800"}
                          >
                            {channel}
                          </Badge>
                        ))}
                      </div>
                    </TableCell>
                    <TableCell className="text-center">{log.recipient_count}</TableCell>
                    <TableCell className="text-center">
                      <span className="flex items-center justify-center gap-1">
                        <SendIcon className="h-3 w-3 text-blue-500" />
                        {log.sent_count}
                      </span>
                    </TableCell>
                    <TableCell className="text-center">
                      <span className="flex items-center justify-center gap-1">
                        <MarkEmailReadIcon className="h-3 w-3 text-green-500" />
                        {log.delivered_count}
                      </span>
                    </TableCell>
                    <TableCell className="text-center">
                      {log.failed_count > 0 ? (
                        <span className="flex items-center justify-center gap-1 text-red-600">
                          <ErrorOutlineIcon className="h-3 w-3" />
                          {log.failed_count}
                        </span>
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
            <div className="text-center py-12 text-muted-foreground">
              <SendIcon className="h-12 w-12 mx-auto mb-4 opacity-20" />
              <p>No broadcasts yet</p>
              <p className="text-sm mt-2">
                Communication broadcasts from templates will appear here
              </p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
