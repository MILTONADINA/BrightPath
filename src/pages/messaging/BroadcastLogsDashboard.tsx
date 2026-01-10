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
import { useTranslation } from "react-i18next";

interface BroadcastLog { id: string; subject: string; broadcast_type: string; channels?: string[]; recipient_count: number; sent_count: number; delivered_count: number; failed_count: number; created_at: string }

export default function BroadcastLogsDashboard() {
  const { t } = useTranslation('pages');
  const { logs, isLoading, error } = useBroadcastLogs();

  if (isLoading) {
    return <div className="flex items-center justify-center min-h-[400px]"><CircularProgress className="h-8 w-8 animate-spin text-primary" /></div>;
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
  const typedLogs = (logs || []) as BroadcastLog[];
  const totalSent = typedLogs.reduce((s, l) => s + l.sent_count, 0);
  const totalDelivered = typedLogs.reduce((s, l) => s + l.delivered_count, 0);
  const totalFailed = typedLogs.reduce((s, l) => s + l.failed_count, 0);

  const typeColors: Record<string, string> = { single_tenant: "bg-blue-100 text-blue-800", multi_tenant: "bg-purple-100 text-purple-800", organization_wide: "bg-green-100 text-green-800" };

  return (
    <div className="space-y-6">
      <PageHeader title="Broadcast Logs" description="View communication broadcasts" />

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Broadcasts</CardTitle>
            <CampaignIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{typedLogs.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Messages Sent</CardTitle>
            <SendIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-purple-600">{totalSent.toLocaleString()}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Delivered</CardTitle>
            <CheckCircleIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">{totalDelivered.toLocaleString()}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Failed</CardTitle>
            <ErrorIcon className="h-4 w-4 text-red-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-red-600">{totalFailed.toLocaleString()}</div></CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Broadcast History</CardTitle><CardDescription>{typedLogs.length} broadcasts</CardDescription></CardHeader>
        <CardContent>
          {typedLogs.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Subject</TableHead><TableHead>Type</TableHead><TableHead>Channels</TableHead><TableHead className="text-center">Delivery</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedLogs.slice(0, 15).map((l) => {
                  const deliveryRate = l.recipient_count > 0 ? (l.delivered_count / l.recipient_count) * 100 : 0;
                  return (
                    <TableRow key={l.id}>
                      <TableCell>{format(new Date(l.created_at), "MMM d, h:mm a")}</TableCell>
                      <TableCell className="font-medium max-w-[200px] truncate">{l.subject}</TableCell>
                      <TableCell><Badge className={typeColors[l.broadcast_type] || ""}>{l.broadcast_type}</Badge></TableCell>
                      <TableCell>{l.channels?.join(", ") || "-"}</TableCell>
                      <TableCell className="text-center">
                        <div className="flex items-center gap-2">
                          <Progress value={deliveryRate} className="h-2 w-16" />
                          <span className="text-xs">{l.delivered_count}/{l.recipient_count}</span>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          ) : (<div className="text-center py-12 text-muted-foreground"><CampaignIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No broadcasts</p></div>)}
        </CardContent>
      </Card>
    </div>
  );
}
