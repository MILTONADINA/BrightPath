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
import { Box } from "@mui/material";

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
          <Badge variant="default" sx={{ bgcolor: 'success.main' }}>
            <CheckCircleIcon sx={{ height: 12, width: 12, mr: 0.5 }} />
            Delivered
          </Badge>
        );
      case "pending":
        return (
          <Badge variant="secondary">
            <AccessTimeIcon sx={{ height: 12, width: 12, mr: 0.5 }} />
            Pending
          </Badge>
        );
      case "failed":
        return (
          <Badge variant="destructive">
            <WarningIcon sx={{ height: 12, width: 12, mr: 0.5 }} />
            Failed
          </Badge>
        );
      case "read":
        return (
          <Badge variant="default" sx={{ bgcolor: 'primary.main' }}>
            <VisibilityIcon sx={{ height: 12, width: 12, mr: 0.5 }} />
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
        return <MailIcon sx={{ height: 16, width: 16 }} />;
      case "sms":
        return <SmartphoneIcon sx={{ height: 16, width: 16 }} />;
      case "whatsapp":
        return <ChatBubbleIcon sx={{ height: 16, width: 16 }} />;
      default:
        return <ChatIcon sx={{ height: 16, width: 16 }} />;
    }
  };

  return (
    <Card>
      <CardHeader>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <HistoryIcon sx={{ height: 20, width: 20 }} />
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
        </Box>
      </CardHeader>
      {showSentMessages && (
        <CardContent>
          {isLoading ? (
            <Box sx={{ textAlign: 'center', py: 4 }}>
              <LoadingSpinner />
            </Box>
          ) : messages && messages.length > 0 ? (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
              {messages.map((message) => (
                <Box
                  key={message.id}
                  sx={{ border: 1, borderColor: 'divider', borderRadius: 2, p: 2, display: 'flex', flexDirection: 'column', gap: 1 }}
                >
                  <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                    <Box sx={{ flex: 1 }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5 }}>
                        {getChannelIcon(message.channel)}
                        <Box component="h3" sx={{ fontWeight: 600 }}>
                          {message.subject || "No subject"}
                        </Box>
                        {getStatusBadge(message.status)}
                      </Box>
                      <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>
                        {message.body}
                      </Box>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mt: 1, fontSize: '0.75rem', color: 'text.secondary' }}>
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
                      </Box>
                    </Box>
                  </Box>
                </Box>
              ))}
            </Box>
          ) : (
            <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
              <ChatIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.5 }} />
              <p>No sent messages yet</p>
            </Box>
          )}
        </CardContent>
      )}
    </Card>
  );
}
