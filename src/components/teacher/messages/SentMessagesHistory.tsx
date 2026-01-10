import { useState } from "react";
import { format } from "date-fns";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import ChatBubbleIcon from "@mui/icons-material/ChatBubble";
import ChatIcon from "@mui/icons-material/Chat";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import HistoryIcon from "@mui/icons-material/History";
import MailIcon from "@mui/icons-material/Mail";
import SmartphoneIcon from "@mui/icons-material/Smartphone";
import VisibilityIcon from "@mui/icons-material/Visibility";
import WarningIcon from "@mui/icons-material/Warning";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";

interface SentMessage {
  id: string;
  subject?: string;
  body: string;
  channel: string;
  status: string;
  created_at: string;
  sent_at?: string;
  metadata?: { read_at?: string; [key: string]: unknown };
}

interface SentMessagesHistoryProps {
  messages: SentMessage[];
  isLoading: boolean;
}

export function SentMessagesHistory({ messages, isLoading }: SentMessagesHistoryProps) {
  const [showSentMessages, setShowSentMessages] = useState(false);

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "sent":
      case "delivered":
        return (
          <Badge variant="default" className="bg-green-500">
            <CheckCircleIcon className="h-3 w-3 mr-1" />
            Delivered
          </Badge>
        );
      case "pending":
        return (
          <Badge variant="secondary">
            <AccessTimeIcon className="h-3 w-3 mr-1" />
            Pending
          </Badge>
        );
      case "failed":
        return (
          <Badge variant="destructive">
            <WarningIcon className="h-3 w-3 mr-1" />
            Failed
          </Badge>
        );
      case "read":
        return (
          <Badge variant="default" className="bg-blue-500">
            <VisibilityIcon className="h-3 w-3 mr-1" />
            Read
          </Badge>
        );
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  const getChannelIcon = (channel: string) => {
    switch (channel) {
      case "email":
        return <MailIcon className="h-4 w-4" />;
      case "sms":
        return <SmartphoneIcon className="h-4 w-4" />;
      case "whatsapp":
        return <ChatBubbleIcon className="h-4 w-4" />;
      default:
        return <ChatIcon className="h-4 w-4" />;
    }
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <HistoryIcon className="h-5 w-5" />
              Sent Messages
            </CardTitle>
            <CardDescription>
              Track delivery status of your messages
            </CardDescription>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowSentMessages(!showSentMessages)}
          >
            {showSentMessages ? "Hide" : "Show"} History
          </Button>
        </div>
      </CardHeader>
      {showSentMessages && (
        <CardContent>
          {isLoading ? (
            <div className="text-center py-8">
              <LoadingSpinner />
            </div>
          ) : messages && messages.length > 0 ? (
            <div className="space-y-3">
              {messages.map((message) => (
                <div
                  key={message.id}
                  className="border rounded-lg p-4 space-y-2"
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        {getChannelIcon(message.channel)}
                        <h3 className="font-semibold">
                          {message.subject || "No subject"}
                        </h3>
                        {getStatusBadge(message.status)}
                      </div>
                      <p className="text-sm text-muted-foreground line-clamp-2">
                        {message.body}
                      </p>
                      <div className="flex items-center gap-4 mt-2 text-xs text-muted-foreground">
                        <span>
                          Sent:{" "}
                          {format(
                            new Date(message.created_at),
                            "MMM d, yyyy h:mm a"
                          )}
                        </span>
                        {message.sent_at && (
                          <span>
                            Delivered:{" "}
                            {format(
                              new Date(message.sent_at),
                              "MMM d, yyyy h:mm a"
                            )}
                          </span>
                        )}
                        {message.metadata?.read_at && (
                          <span>
                            Read:{" "}
                            {format(
                              new Date(message.metadata.read_at as string),
                              "MMM d, yyyy h:mm a"
                            )}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8 text-muted-foreground">
              <ChatIcon className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>No sent messages yet</p>
            </div>
          )}
        </CardContent>
      )}
    </Card>
  );
}
