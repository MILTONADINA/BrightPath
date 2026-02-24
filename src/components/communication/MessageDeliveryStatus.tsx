/**
 * Message Delivery Status Component
 * Shows per-recipient delivery tracking for SMS/WhatsApp messages
 * Matches specification: Per-recipient status display with retry functionality
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import CancelIcon from "@mui/icons-material/Cancel";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ErrorIcon from "@mui/icons-material/Error";
import RefreshIcon from "@mui/icons-material/Refresh";
import {
  fetchMessageDeliveryRecipients,
  retryFailedDelivery,
} from "@/lib/api/communication";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { format } from "date-fns";
import { useToast } from "@/hooks/useToast";
import { useMessage } from "@/hooks/useMessages";

interface MessageDeliveryStatusProps {
  messageId: string;
  channel: "sms" | "whatsapp" | "email" | "internal";
}

interface RecipientStatus {
  id: string;
  recipient_id: string;
  recipient_name: string;
  recipient_phone?: string;
  status: "pending" | "sent" | "delivered" | "read" | "failed";
  sent_at: string | null;
  delivered_at: string | null;
  read_at: string | null;
  error_message: string | null;
  metadata?: Record<string, unknown>;
}

export function MessageDeliveryStatus({
  messageId,
  channel,
}: MessageDeliveryStatusProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Internal messages logic
  const { data: internalMessage, isLoading: isInternalLoading } = useMessage(
    channel === "internal" ? messageId : undefined
  );

  // Fetch all delivery recipients via API - for SMS/WhatsApp/Email
  const { data: legacyRecipients, isLoading: isLegacyLoading } = useQuery({
    queryKey: ["message-delivery", messageId],
    queryFn: async () => {
      const data = await fetchMessageDeliveryRecipients(messageId, channel);
      return data as RecipientStatus[];
    },
    enabled: !!messageId && channel !== "internal",
    refetchInterval: 10000,
  });

  // Combine or select data
  const recipients = channel === "internal"
    ? (internalMessage?.message_recipients || []).map(r => ({
      id: r.users?.email || r.status,
      recipient_id: "unknown",
      recipient_name: r.users ? `${r.users.first_name || ''} ${r.users.last_name || ''}`.trim() : "Unknown",
      recipient_phone: r.users?.phone || undefined,
      status: (r.status as RecipientStatus['status']) || 'sent',
      sent_at: r.sent_at || null,
      delivered_at: null,
      read_at: r.read_at || null,
      error_message: null,
      metadata: {}
    }))
    : legacyRecipients;

  const isLoading = channel === "internal" ? isInternalLoading : isLegacyLoading;


  const retryFailed = useMutation({
    mutationFn: async (notificationId: string) => {
      await retryFailedDelivery(notificationId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["message-delivery", messageId],
      });
      toast({
        title: "Retry initiated",
        description: "The message is being resent to the recipient.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Retry failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const getStatusIcon = (status: RecipientStatus["status"]) => {
    switch (status) {
      case "delivered":
      case "read":
        return <CheckCircleIcon className="h-4 w-4 text-success" />;
      case "sent":
        return <AccessTimeIcon className="h-4 w-4 text-muted-foreground" />;
      case "failed":
        return <CancelIcon className="h-4 w-4 text-destructive" />;
      default:
        return (
          <AccessTimeIcon className="h-4 w-4 text-muted-foreground animate-pulse" />
        );
    }
  };

  const getStatusBadge = (status: RecipientStatus["status"]) => {
    const variants: Record<
      string,
      "default" | "secondary" | "destructive" | "outline"
    > = {
      delivered: "default",
      read: "default",
      sent: "secondary",
      pending: "outline",
      failed: "destructive",
    };

    return (
      <Badge variant={variants[status] || "outline"} className="text-xs">
        {status.toUpperCase()}
      </Badge>
    );
  };

  if (isLoading) {
    return (
      <Card>
        <CardContent className="py-8">
          <div className="flex items-center justify-center">
            <RefreshIcon className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!recipients || recipients.length === 0) {
    return (
      <Alert>
        <ErrorIcon className="h-4 w-4" />
        <AlertDescription>
          No delivery information available for this message.
        </AlertDescription>
      </Alert>
    );
  }

  const stats = {
    total: recipients.length,
    delivered: recipients.filter(
      (r) => r.status === "delivered" || r.status === "read"
    ).length,
    pending: recipients.filter(
      (r) => r.status === "pending" || r.status === "sent"
    ).length,
    failed: recipients.filter((r) => r.status === "failed").length,
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Delivery Status</CardTitle>
        <CardDescription>
          Tracking delivery for {stats.total} recipient
          {stats.total !== 1 ? "s" : ""}
        </CardDescription>
        <div className="flex gap-4 pt-2">
          <div className="text-sm">
            <span className="font-medium text-success">{stats.delivered}</span>{" "}
            <span className="text-muted-foreground">Delivered</span>
          </div>
          <div className="text-sm">
            <span className="font-medium text-muted-foreground">
              {stats.pending}
            </span>{" "}
            <span className="text-muted-foreground">Pending</span>
          </div>
          <div className="text-sm">
            <span className="font-medium text-destructive">{stats.failed}</span>{" "}
            <span className="text-muted-foreground">Failed</span>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Recipient</TableHead>
              <TableHead>Phone</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Sent</TableHead>
              <TableHead>Delivered</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {recipients.map((recipient) => (
              <TableRow key={recipient.id}>
                <TableCell className="font-medium">
                  {recipient.recipient_name}
                </TableCell>
                <TableCell className="text-muted-foreground">
                  {recipient.recipient_phone || "N/A"}
                </TableCell>
                <TableCell>
                  <div className="flex items-center gap-2">
                    {getStatusIcon(recipient.status)}
                    {getStatusBadge(recipient.status)}
                  </div>
                </TableCell>
                <TableCell className="text-sm text-muted-foreground">
                  {recipient.sent_at
                    ? format(new Date(recipient.sent_at), "MMM d, HH:mm")
                    : "—"}
                </TableCell>
                <TableCell className="text-sm text-muted-foreground">
                  {recipient.delivered_at
                    ? format(new Date(recipient.delivered_at), "MMM d, HH:mm")
                    : recipient.read_at
                      ? format(new Date(recipient.read_at), "MMM d, HH:mm")
                      : "—"}
                </TableCell>
                <TableCell className="text-right">
                  {recipient.status === "failed" && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => retryFailed.mutate(recipient.id)}
                      disabled={retryFailed.isPending}
                      className="flex items-center gap-1"
                    >
                      <RefreshIcon className="h-3 w-3" />
                      Retry
                    </Button>
                  )}
                  {recipient.error_message && (
                    <div className="text-xs text-destructive mt-1">
                      {recipient.error_message}
                    </div>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
