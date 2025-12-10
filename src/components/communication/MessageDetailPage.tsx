/**
 * Message Detail Page
 * Shows full message details with per-recipient delivery tracking
 */

import { useParams, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";
import { MessageDeliveryStatus } from "./MessageDeliveryStatus";
import { format } from "date-fns";
import { DashboardLayout } from "@/components/DashboardLayout";

export function MessageDetailPage() {
  const { messageId } = useParams<{ messageId: string }>();
  const navigate = useNavigate();

  const { data: message, isLoading } = useQuery({
    queryKey: ["message-detail", messageId],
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

      if (error) throw error;
      return data;
    },
    enabled: !!messageId,
  });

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

  if (!message) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center min-h-[400px]">
          <div className="text-muted-foreground">Message not found</div>
        </div>
      </DashboardLayout>
    );
  }

  const creator = message.profiles as unknown as { full_name: string } | null;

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
                import("@/lib/production-logger")
                  .then(({ prodConsole }) => {
                    prodConsole.error(
                      "[MessageDetailPage] Navigation error:",
                      error
                    );
                  })
                  .catch(() =>
                    console.error(
                      "[MessageDetailPage] Logger import failed, error:",
                      error
                    )
                  );
              }
            }}
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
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
              Created by {creator?.full_name || "Unknown"} •{" "}
              {message.recipient_count} recipient
              {message.recipient_count !== 1 ? "s" : ""}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="prose max-w-none">
              <p className="whitespace-pre-wrap">{message.message_preview}</p>
            </div>
            <div className="mt-4 pt-4 border-t space-y-2 text-sm text-muted-foreground">
              <div>
                <span className="font-medium">Status:</span> {message.status}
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
          channel="sms" // This should be determined from the message data
        />
      </div>
    </DashboardLayout>
  );
}
