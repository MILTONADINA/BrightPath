import { useState } from "react";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import ChatBubbleIcon from "@mui/icons-material/ChatBubble";
import ChatIcon from "@mui/icons-material/Chat";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import MailIcon from "@mui/icons-material/Mail";
import PhoneIcon from "@mui/icons-material/Phone";
import SendIcon from "@mui/icons-material/Send";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  fetchStudentCommunicationMessages,
  sendParentToSchoolMessage,
  type CommunicationMessage,
} from "@/lib/api/communication";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { format } from "date-fns";
import { Skeleton } from "@/components/ui/skeleton";

interface CommunicationCenterProps {
  studentId: string;
}

export function CommunicationCenter({ studentId }: CommunicationCenterProps) {
  const [newMessage, setNewMessage] = useState("");
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  // Fetch real messages via API
  const { data: messages, isLoading } = useQuery({
    queryKey: ["communication-messages", studentId, profile?.id],
    queryFn: async (): Promise<CommunicationMessage[]> => {
      if (!profile?.id) return [];
      return fetchStudentCommunicationMessages(studentId);
    },
    enabled: !!studentId && !!profile?.id,
  });

  // Calculate stats from messages
  const totalMessages = messages?.length || 0;
  const readMessages = messages?.filter(m => m.status === "read").length || 0;
  const readRate = totalMessages > 0 ? Math.round((readMessages / totalMessages) * 100) : 0;

  const getMessageIcon = (type: string) => {
    switch (type) {
      case "sms":
        return <PhoneIcon className="h-4 w-4 text-blue-500" />;
      case "email":
        return <MailIcon className="h-4 w-4 text-green-500" />;
      case "whatsapp":
        return <ChatBubbleIcon className="h-4 w-4 text-green-600" />;
      default:
        return <ChatIcon className="h-4 w-4" />;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "sent":
        return "secondary";
      case "delivered":
        return "default";
      case "read":
        return "default";
      default:
        return "outline";
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "sent":
        return <AccessTimeIcon className="h-4 w-4 text-muted-foreground" />;
      case "delivered":
        return <CheckCircleIcon className="h-4 w-4 text-blue-500" />;
      case "read":
        return <CheckCircleIcon className="h-4 w-4 text-green-500" />;
      default:
        return null;
    }
  };

  const handleSendMessage = async () => {
    if (!newMessage.trim() || !profile?.id || !studentId) return;

    try {
      await sendParentToSchoolMessage(studentId, newMessage);

      toast.success("Message sent successfully. The school will respond soon.");
      setNewMessage("");

      queryClient.invalidateQueries({ queryKey: ["communication-messages"] });
    } catch {
      toast.error("Unable to send message at this time.");
    }
  };

  return (
    <div className="space-y-6">
      {studentId && (
        <>
          {/* Quick Stats */}
          <div className="grid gap-4 md:grid-cols-3">
            <Card>
              <CardHeader className="pb-2">
                <div className="flex items-center gap-2">
                  <ChatIcon className="h-4 w-4 text-primary" />
                  <p className="text-sm text-muted-foreground">Total Messages</p>
                </div>
              </CardHeader>
              <CardContent>
                {isLoading ? (
                  <Skeleton className="h-8 w-16 mb-2" />
                ) : (
                  <>
                    <p className="text-2xl font-bold">{totalMessages}</p>
                    <p className="text-xs text-muted-foreground">Total messages</p>
                  </>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <div className="flex items-center gap-2">
                  <CheckCircleIcon className="h-4 w-4 text-success" />
                  <p className="text-sm text-muted-foreground">Read Rate</p>
                </div>
              </CardHeader>
              <CardContent>
                {isLoading ? (
                  <Skeleton className="h-8 w-16 mb-2" />
                ) : (
                  <>
                    <p className="text-2xl font-bold">{readRate}%</p>
                    <p className="text-xs text-muted-foreground">Message read rate</p>
                  </>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <div className="flex items-center gap-2">
                  <AccessTimeIcon className="h-4 w-4 text-warning" />
                  <p className="text-sm text-muted-foreground">Response Time</p>
                </div>
              </CardHeader>
              <CardContent>
                {isLoading ? (
                  <Skeleton className="h-8 w-16 mb-2" />
                ) : (
                  <>
                    <p className="text-2xl font-bold">N/A</p>
                    <p className="text-xs text-muted-foreground">Average response</p>
                  </>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Send New Message */}
          <Card>
            <CardHeader>
              <CardTitle>Send Message to School</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">Message</label>
                <Textarea
                  placeholder="Type your message here..."
                  value={newMessage}
                  onChange={(e) => setNewMessage(e.target.value)}
                  rows={4}
                />
              </div>
              <div className="flex gap-2">
                <Button onClick={handleSendMessage} disabled={!newMessage.trim()}>
                  <SendIcon className="h-4 w-4 mr-2" />
                  Send Message
                </Button>
                <Button variant="outline">
                  <PhoneIcon className="h-4 w-4 mr-2" />
                  Call School
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Message History */}
          <Card>
            <CardHeader>
              <CardTitle>Message History</CardTitle>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <div className="space-y-4">
                  {[...Array(3)].map((_, i) => (
                    <Skeleton key={i} className="h-24 w-full" />
                  ))}
                </div>
              ) : messages && messages.length > 0 ? (
                <div className="space-y-4">
                  {messages.map((message) => (
                    <div key={message.id} className="flex items-start gap-3 p-4 border rounded-lg">
                      <div className="flex-shrink-0">
                        {getMessageIcon(message.type)}
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center justify-between mb-2">
                          <p className="font-medium">{message.sender}</p>
                          <div className="flex items-center gap-2">
                            {getStatusIcon(message.status)}
                            <Badge variant={getStatusColor(message.status)}>
                              {message.status}
                            </Badge>
                          </div>
                        </div>
                        <p className="text-sm text-muted-foreground mb-2">{message.content}</p>
                        <p className="text-xs text-muted-foreground">
                          {format(new Date(message.timestamp), "MMM d, yyyy h:mm a")}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  <ChatIcon className="h-8 w-8 mx-auto mb-2 opacity-50" />
                  <p>No messages found</p>
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
