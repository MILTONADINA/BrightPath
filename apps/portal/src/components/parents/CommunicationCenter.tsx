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
import { Box } from "@mui/material";

interface CommunicationCenterProps {
  studentId: string;
}

const STUDENT_THREAD_WINDOW = 200;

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

  // INV-TRUTH-004: the student-thread endpoint hard-caps its response at 200;
  // without a total aggregate, both figures describe only the loaded rows.
  const totalMessages = messages?.length || 0;
  const readMessages = messages?.filter(m => m.status === "read").length || 0;
  const readRate = totalMessages > 0 ? Math.round((readMessages / totalMessages) * 100) : 0;

  const getMessageIcon = (type: string) => {
    switch (type) {
      case "sms":
        return <PhoneIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />;
      case "email":
        return <MailIcon sx={{ height: 16, width: 16, color: 'success.main' }} />;
      case "whatsapp":
        return <ChatBubbleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />;
      default:
        return <ChatIcon sx={{ height: 16, width: 16 }} />;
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
        return <AccessTimeIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />;
      case "delivered":
        return <CheckCircleIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />;
      case "read":
        return <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />;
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

      await queryClient.invalidateQueries({ queryKey: ["communication-messages"] });
    } catch {
      toast.error("Unable to send message at this time.");
    }
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      {studentId && (
        <>
          {/* Quick Stats */}
          <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { md: 'repeat(3, 1fr)' } }}>
            <Card>
              <CardHeader sx={{ pb: 1 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <ChatIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Messages loaded ({STUDENT_THREAD_WINDOW} maximum)</Box>
                </Box>
              </CardHeader>
              <CardContent>
                {isLoading ? (
                  <Skeleton sx={{ height: 32, width: 64, mb: 1 }} />
                ) : (
                  <>
                    <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{totalMessages}</Box>
                    <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Capped thread response</Box>
                  </>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader sx={{ pb: 1 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Read rate (loaded messages)</Box>
                </Box>
              </CardHeader>
              <CardContent>
                {isLoading ? (
                  <Skeleton sx={{ height: 32, width: 64, mb: 1 }} />
                ) : (
                  <>
                    <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{readRate}%</Box>
                    <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Up to {STUDENT_THREAD_WINDOW} loaded messages</Box>
                  </>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader sx={{ pb: 1 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <AccessTimeIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Response Time</Box>
                </Box>
              </CardHeader>
              <CardContent>
                {isLoading ? (
                  <Skeleton sx={{ height: 32, width: 64, mb: 1 }} />
                ) : (
                  <>
                    <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>N/A</Box>
                    <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Average response</Box>
                  </>
                )}
              </CardContent>
            </Card>
          </Box>

          {/* Send New Message */}
          <Card>
            <CardHeader>
              <CardTitle>Send Message to School</CardTitle>
            </CardHeader>
            <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Box component="label" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Message</Box>
                <Textarea
                  placeholder="Type your message here..."
                  value={newMessage}
                  onChange={(e) => setNewMessage(e.target.value)}
                  rows={4}
                />
              </Box>
              <Box sx={{ display: 'flex', gap: 1 }}>
                <Button onClick={() => { void handleSendMessage(); /* handleSendMessage catches its own errors */ }} disabled={!newMessage.trim()}>
                  <SendIcon sx={{ height: 16, width: 16, mr: 1 }} />
                  Send Message
                </Button>
              </Box>
            </CardContent>
          </Card>

          {/* Message History */}
          <Card>
            <CardHeader>
              <CardTitle>Message History</CardTitle>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  {[...Array(3)].map((_, i) => (
                    <Skeleton key={i} sx={{ height: 96, width: '100%' }} />
                  ))}
                </Box>
              ) : messages && messages.length > 0 ? (
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  {messages.map((message) => (
                    <Box key={message.id} sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5, p: 2, border: 1, borderColor: 'divider', borderRadius: 2 }}>
                      <Box sx={{ flexShrink: 0 }}>
                        {getMessageIcon(message.type)}
                      </Box>
                      <Box sx={{ flex: 1 }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
                          <Box component="p" sx={{ fontWeight: 500 }}>{message.sender}</Box>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                            {getStatusIcon(message.status)}
                            <Badge variant={getStatusColor(message.status)}>
                              {message.status}
                            </Badge>
                          </Box>
                        </Box>
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mb: 1 }}>{message.content}</Box>
                        <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                          {format(new Date(message.timestamp), "MMM d, yyyy h:mm a")}
                        </Box>
                      </Box>
                    </Box>
                  ))}
                </Box>
              ) : (
                <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                  <ChatIcon sx={{ height: 32, width: 32, mx: 'auto', mb: 1, opacity: 0.5 }} />
                  <p>No messages found</p>
                </Box>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </Box>
  );
}
