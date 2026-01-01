/**
 * Message Detail Page
 * Shows full message details with per-recipient delivery tracking
 */

import { useParams, useNavigate } from "react-router-dom";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useMessage } from "@/hooks/use-messages";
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

export function MessageDetailPage() {
  const { messageId } = useParams<{ messageId: string }>();
  const navigate = useNavigate();

  // Try fetching as internal message
  const { data: internalMessage, isLoading: isInternalLoading } = useMessage(messageId);

  // Fetch as broadcast log (fallback)
  const { data: broadcastMessage, isLoading: isBroadcastLoading } = useQuery({
    queryKey: ["message-detail-broadcast", messageId],
    queryFn: async () => {
      if (!messageId) throw new Error("Message ID required");

      const { data, error } = await supabase
        .from("broadcast_logs")
        .select(
          `
          id,
          message_preview,
          recipient_count,
          status,
          sent_at,
          created_at,
          created_by,
          profiles!broadcast_logs_created_by_fkey (
            full_name
          )
        `
        )
        .eq("id", messageId)
        .single();

      if (error) {
        if (error.code === "PGRST116") return null; // Not found
        throw error;
      }
      return data;
    },
    enabled: !!messageId && !internalMessage,
  });

  const isLoading = isInternalLoading || (isBroadcastLoading && !internalMessage && !broadcastMessage);

  if (isLoading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center min-h-[400px]">
          <div className="text-muted-foreground">
            Loading message details...
          </div>
        </div>
      </DashboardLayout>
    );
  }

  const message = internalMessage || broadcastMessage;

  if (!message) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center min-h-[400px]">
          <div className="text-muted-foreground">Message not found</div>
        </div>
      </DashboardLayout>
    );
  }

  const creatorName = internalMessage
    ? (internalMessage.users ? `${internalMessage.users.first_name} ${internalMessage.users.last_name}`.trim() : "Unknown")
    : ((message as BroadcastMessage).profiles?.full_name || "Unknown");

  const messageBody = internalMessage ? internalMessage.body : (message as BroadcastMessage).message_preview;
  const recipientCount = internalMessage ? (internalMessage.message_recipients?.length || 0) : ((message as BroadcastMessage).recipient_count || 0);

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
      <div className="space-y-6">
        <div className="flex items-center gap-4">
          <Button
            variant="ghost"
            size="icon"
            aria-label="Go back"
            onClick={() => {
              try {
                navigate(-1);
              } catch (error) {
                // Ignore navigation errors
              }
            }}
          >
            <ArrowBackIcon className="h-4 w-4" aria-hidden="true" />
          </Button>
          <div>
            <h1 className="text-3xl font-bold">Message Details</h1>
            <p className="text-muted-foreground">
              Sent on{" "}
              {message.created_at
                ? format(
                  new Date(message.created_at),
                  "MMMM d, yyyy 'at' HH:mm"
                )
                : "Unknown date"}
            </p>
          </div>
        </div>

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
            <div className="prose max-w-none">
              <p className="whitespace-pre-wrap">{messageBody}</p>
            </div>
            <div className="mt-4 pt-4 border-t space-y-2 text-sm text-muted-foreground">
              <div>
                <span className="font-medium">Status:</span> {message.status || 'Sent'}
              </div>
              {message.sent_at && (
                <div>
                  <span className="font-medium">Sent:</span>{" "}
                  {format(new Date(message.sent_at), "MMMM d, yyyy 'at' HH:mm")}
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        <MessageDeliveryStatus
          messageId={messageId!}
          channel={channel}
        />
      </div>
    </DashboardLayout>
  );
}
