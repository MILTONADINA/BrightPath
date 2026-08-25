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
import { Box } from "@mui/material";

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
  const internalQuery = useMessage(
    channel === "internal" ? messageId : undefined
  );
  const { data: internalMessage, isLoading: isInternalLoading } = internalQuery;

  // Fetch all delivery recipients via API - for SMS/WhatsApp/Email
  const legacyQuery = useQuery({
    queryKey: ["message-delivery", messageId],
    queryFn: async () => {
      const data = await fetchMessageDeliveryRecipients(messageId, channel);
      return data as RecipientStatus[];
    },
    enabled: !!messageId && channel !== "internal",
    refetchInterval: 10000,
  });
  const { data: legacyRecipients, isLoading: isLegacyLoading } = legacyQuery;

  // Combine or select data
  const recipients = channel === "internal"
    ? (internalMessage?.message_recipients || []).map(r => ({
      id: r.recipient_id,
      recipient_id: r.recipient_id,
      recipient_name: `${r.users.first_name} ${r.users.last_name}`.trim() || "Unknown",
      recipient_phone: undefined,
      status: (r.read_at ? 'read' : 'sent') as RecipientStatus['status'],
      sent_at: internalMessage?.sent_at || null,
      delivered_at: null,
      read_at: r.read_at,
      error_message: null,
      metadata: {}
    }))
    : legacyRecipients;

  const isLoading = channel === "internal" ? isInternalLoading : isLegacyLoading;
  const readError = channel === "internal" ? internalQuery.error : legacyQuery.error;
  const retryRead = channel === "internal" ? internalQuery.refetch : legacyQuery.refetch;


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
        return <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />;
      case "sent":
        return <AccessTimeIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />;
      case "failed":
        return <CancelIcon sx={{ height: 16, width: 16, color: 'error.main' }} />;
      default:
        return (
          <AccessTimeIcon sx={{ height: 16, width: 16, color: 'text.secondary', animation: 'pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite' }} />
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
      <Badge variant={variants[status] || "outline"} sx={{ fontSize: '0.75rem' }}>
        {status.toUpperCase()}
      </Badge>
    );
  };

  if (isLoading) {
    return (
      <Card>
        <CardContent sx={{ py: 4 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <RefreshIcon sx={{ height: 24, width: 24, animation: 'spin 1s linear infinite', color: 'text.secondary' }} />
          </Box>
        </CardContent>
      </Card>
    );
  }

  if (readError) {
    return (
      <Alert variant="destructive">
        <ErrorIcon sx={{ height: 16, width: 16 }} />
        <AlertDescription>
          Delivery information unavailable. <Button onClick={() => void retryRead()}>Retry</Button>
        </AlertDescription>
      </Alert>
    );
  }

  if (!recipients || recipients.length === 0) {
    return (
      <Alert>
        <ErrorIcon sx={{ height: 16, width: 16 }} />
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
        <Box sx={{ display: 'flex', gap: 2, pt: 1 }}>
          <Box sx={{ fontSize: '0.875rem' }}>
            <Box component="span" sx={{ fontWeight: 500, color: 'success.main' }}>{stats.delivered}</Box>{" "}
            <Box component="span" sx={{ color: 'text.secondary' }}>Delivered</Box>
          </Box>
          <Box sx={{ fontSize: '0.875rem' }}>
            <Box component="span" sx={{ fontWeight: 500, color: 'text.secondary' }}>
              {stats.pending}
            </Box>{" "}
            <Box component="span" sx={{ color: 'text.secondary' }}>Pending</Box>
          </Box>
          <Box sx={{ fontSize: '0.875rem' }}>
            <Box component="span" sx={{ fontWeight: 500, color: 'error.main' }}>{stats.failed}</Box>{" "}
            <Box component="span" sx={{ color: 'text.secondary' }}>Failed</Box>
          </Box>
        </Box>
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
              <TableHead sx={{ textAlign: 'right' }}>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {recipients.map((recipient) => (
              <TableRow key={recipient.id}>
                <TableCell sx={{ fontWeight: 500 }}>
                  {recipient.recipient_name}
                </TableCell>
                <TableCell sx={{ color: 'text.secondary' }}>
                  {recipient.recipient_phone || "N/A"}
                </TableCell>
                <TableCell>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    {getStatusIcon(recipient.status)}
                    {getStatusBadge(recipient.status)}
                  </Box>
                </TableCell>
                <TableCell sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                  {recipient.sent_at
                    ? format(new Date(recipient.sent_at), "MMM d, HH:mm")
                    : "—"}
                </TableCell>
                <TableCell sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                  {recipient.delivered_at
                    ? format(new Date(recipient.delivered_at), "MMM d, HH:mm")
                    : recipient.read_at
                      ? format(new Date(recipient.read_at), "MMM d, HH:mm")
                      : "—"}
                </TableCell>
                <TableCell sx={{ textAlign: 'right' }}>
                  {recipient.status === "failed" && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => retryFailed.mutate(recipient.id)}
                      disabled={retryFailed.isPending}
                      sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}
                    >
                      <RefreshIcon sx={{ height: 12, width: 12 }} />
                      Retry
                    </Button>
                  )}
                  {recipient.error_message && (
                    <Box sx={{ fontSize: '0.75rem', color: 'error.main', mt: 0.5 }}>
                      {recipient.error_message}
                    </Box>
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
