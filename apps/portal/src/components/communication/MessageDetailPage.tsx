/**
 * Message Detail Page
 * Shows full message details with per-recipient delivery tracking
 */

import { useParams, useNavigate } from "react-router-dom";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import { useQuery } from "@tanstack/react-query";
import { fetchBroadcastLogById } from "@/lib/api/communication";
import { useMessage } from "@/hooks/useMessages";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { MessageDeliveryStatus } from "./MessageDeliveryStatus";
import { format } from "date-fns";
import { DashboardLayout } from "@/components/DashboardLayout";
import { Box } from "@mui/material";
import { ErrorState } from "@/components/shared/ErrorState";

interface BroadcastMessage {
  id: string;
  message_preview?: string;
  recipient_count?: number;
  status?: string;
  sent_at?: string;
  created_at?: string;
  created_by?: string;
  profiles?: { full_name?: string };
}

/** Narrow the untyped broadcast-log row to the fields this page renders. */
function toBroadcastMessage(row: Record<string, unknown> | null): BroadcastMessage | null {
  if (!row) return null;
  const str = (value: unknown) => (typeof value === "string" ? value : undefined);
  const profiles =
    row.profiles && typeof row.profiles === "object"
      ? { full_name: str((row.profiles as Record<string, unknown>).full_name) }
      : undefined;
  return {
    id: str(row.id) ?? "",
    message_preview: str(row.message_preview),
    recipient_count: typeof row.recipient_count === "number" ? row.recipient_count : undefined,
    status: str(row.status),
    sent_at: str(row.sent_at),
    created_at: str(row.created_at),
    created_by: str(row.created_by),
    profiles,
  };
}

export function MessageDetailPage() {
  const { messageId } = useParams<{ messageId: string }>();
  const navigate = useNavigate();

  // Try fetching as internal message
  const {
    data: internalMessage,
    isLoading: isInternalLoading,
    error: internalError,
    refetch: refetchInternal,
  } = useMessage(messageId);

  // Fetch as broadcast log (fallback)
  const {
    data: broadcastMessage,
    isLoading: isBroadcastLoading,
    error: broadcastError,
    refetch: refetchBroadcast,
  } = useQuery({
    queryKey: ["message-detail-broadcast", messageId],
    queryFn: async () => {
      if (!messageId) throw new Error("Message ID required");
      return toBroadcastMessage(await fetchBroadcastLogById(messageId));
    },
    enabled: !!messageId && !internalMessage,
  });

  const isLoading = isInternalLoading || (isBroadcastLoading && !internalMessage && !broadcastMessage);

  if (!isLoading && internalError && broadcastError && !internalMessage && !broadcastMessage) {
    return (
      <DashboardLayout>
        <ErrorState
          error={internalError}
          title="Message details unavailable"
          message="We couldn't load this message or its broadcast record."
          retry={() => {
            void refetchInternal();
            void refetchBroadcast();
          }}
        />
      </DashboardLayout>
    );
  }

  if (isLoading) {
    return (
      <DashboardLayout>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
          <Box sx={{ color: 'text.secondary' }}>
            Loading message details...
          </Box>
        </Box>
      </DashboardLayout>
    );
  }

  const message = internalMessage || broadcastMessage;

  if (!message) {
    return (
      <DashboardLayout>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
          <Box sx={{ color: 'text.secondary' }}>Message not found</Box>
        </Box>
      </DashboardLayout>
    );
  }

  const creatorName = internalMessage
    ? (internalMessage.users ? `${internalMessage.users.first_name} ${internalMessage.users.last_name}`.trim() : "Unknown")
    : ((message as BroadcastMessage).profiles?.full_name || "Unknown");

  const messageBody = internalMessage ? internalMessage.body : (message as BroadcastMessage).message_preview;
  const recipientCount = internalMessage ? (internalMessage.message_recipients?.length || 0) : ((message as BroadcastMessage).recipient_count || 0);
  const displayStatus = internalMessage
    ? "Sent"
    : (broadcastMessage?.status || "Sent");

  // Determine channel based on message properties
  let channel: "internal" | "sms" | "whatsapp" | "email" = "sms";
  if (internalMessage) {
    channel = "internal";
  } else if (broadcastMessage) {
    // For broadcast messages, try to determine channel from status or message content
    const status = (broadcastMessage as { status?: string }).status?.toLowerCase() || "";
    const preview = (broadcastMessage as { message_preview?: string }).message_preview?.toLowerCase() || "";

    // Check status for channel hints (e.g., "sms_sent", "email_delivered", "whatsapp_pending")
    if (status.includes("email") || preview.includes("email")) {
      channel = "email";
    } else if (status.includes("whatsapp") || preview.includes("whatsapp")) {
      channel = "whatsapp";
    } else {
      // Default to SMS for broadcast messages (most common channel in this system)
      channel = "sms";
    }
  }

  return (
    <DashboardLayout>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Go back"
            onClick={() => {
              try {
                void navigate(-1); // void: navigate does not reject
              } catch {
                // Ignore navigation errors
              }
            }}
          >
            <ArrowBackIcon sx={{ height: 16, width: 16 }} aria-hidden="true" />
          </Button>
          <Box>
            <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Message Details</Box>
            <Box component="p" sx={{ color: 'text.secondary' }}>
              Sent on{" "}
              {message.created_at
                ? format(
                  new Date(message.created_at),
                  "MMMM d, yyyy 'at' HH:mm"
                )
                : "Unknown date"}
            </Box>
          </Box>
        </Box>

        <Card>
          <CardHeader>
            <CardTitle>Message Content</CardTitle>
            <CardDescription>
              Created by {creatorName} •{" "}
              {recipientCount} recipient
              {recipientCount !== 1 ? "s" : ""}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Box sx={{ maxWidth: 'none' }}>
              <Box component="p" sx={{ whiteSpace: 'pre-wrap' }}>{messageBody}</Box>
            </Box>
            <Box sx={{ mt: 2, pt: 2, borderTop: 1, borderColor: 'divider', display: 'flex', flexDirection: 'column', gap: 1, fontSize: '0.875rem', color: 'text.secondary' }}>
              <Box>
                <Box component="span" sx={{ fontWeight: 500 }}>Status:</Box> {displayStatus}
              </Box>
              {message.sent_at && (
                <Box>
                  <Box component="span" sx={{ fontWeight: 500 }}>Sent:</Box>{" "}
                  {format(new Date(message.sent_at), "MMMM d, yyyy 'at' HH:mm")}
                </Box>
              )}
            </Box>
          </CardContent>
        </Card>

        <MessageDeliveryStatus
          messageId={messageId!}
          channel={channel}
        />
      </Box>
    </DashboardLayout>
  );
}
