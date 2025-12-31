import { useState } from "react";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import ChatBubbleIcon from "@mui/icons-material/ChatBubble";
import ChatIcon from "@mui/icons-material/Chat";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import MailIcon from "@mui/icons-material/Mail";
import PhoneIcon from "@mui/icons-material/Phone";
import SendIcon from "@mui/icons-material/Send";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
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

interface Message {
  id: string;
  type: "sms" | "email" | "whatsapp" | "push";
  content: string;
  timestamp: string;
  status: "sent" | "delivered" | "read" | "failed" | "pending";
  sender: string;
}

export function CommunicationCenter({ studentId }: CommunicationCenterProps) {
  const [newMessage, setNewMessage] = useState("");
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  // Fetch real messages from notifications table
  const { data: messages, isLoading } = useQuery({
    queryKey: ["communication-messages", studentId, profile?.id],
    queryFn: async (): Promise<Message[]> => {
      if (!profile?.id) return [];

      // Get student's profile ID
      const { data: student } = await supabase
        .from("students")
        .select("profile_id")
        .eq("id", studentId)
        .maybeSingle();

      if (!student?.profile_id) return [];

      // Fetch notifications for the student
      const { data: notifications } = await supabase
        .from("notifications")
        .select(`
          id,
          channel,
          subject,
          body,
          status,
          created_at,
          profiles!sender_id(
            full_name
          )
        `)
        .eq("recipient_id", student.profile_id)
        .order("created_at", { ascending: false })
        .limit(20);

      // Also fetch messages sent to parent (if profile is parent)
      const { data: parentMessages } = await supabase
        .from("notifications")
        .select(`
          id,
          channel,
          subject,
          body,
          status,
          created_at,
          profiles!sender_id(
            full_name
          )
        `)
        .eq("recipient_id", profile.id)
        .order("created_at", { ascending: false })
        .limit(20);

      const allNotifications = [
        ...(notifications || []),
        ...(parentMessages || []),
      ];

      return allNotifications.map((notif) => ({
        id: notif.id,
        type: (notif.channel || "email") as "sms" | "email" | "whatsapp" | "push",
        content: notif.body || notif.subject || "",
        timestamp: notif.created_at,
        status: (notif.status || "pending") as "sent" | "delivered" | "read" | "failed" | "pending",
        sender: (notif.profiles as { full_name?: string })?.full_name || "School Administration",
      }));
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
      // Get student's profile ID
      const { data: student } = await supabase
        .from("students")
        .select("profile_id")
        .eq("id", studentId)
        .maybeSingle();

      if (!student?.profile_id) {
        toast.error("Student profile not found");
        return;
      }

      // Get school admin/principal profile for sending
      const { data: senderProfile } = await supabase
        .from("profiles")
        .select("id, tenant_id")
        .eq("id", profile.id)
        .maybeSingle();

      if (!senderProfile?.tenant_id) {
        toast.error("Unable to send message - missing tenant context");
        return;
      }

      // Create notification to school admin/principal
      // For parent-to-school messaging, we send to the school's principal or admin
      const { data: schoolAdmin } = await supabase
        .from("user_roles")
        .select("user_id")
        .in("role", ["principal", "school_admin"])
        .eq("tenant_id", senderProfile.tenant_id)
        .limit(1)
        .maybeSingle();

      const recipientId = schoolAdmin?.user_id || profile.id; // Fallback to self if no admin found

      const { error } = await supabase
        .from("notifications")
        .insert({
          recipient_id: recipientId,
          sender_id: profile.id,
          subject: `Message from parent about student`,
          body: newMessage,
          channel: "email",
          status: "pending",
          tenant_id: senderProfile.tenant_id,
        });

      if (error) throw error;

      toast.success("Message sent successfully. The school will respond soon.");
      setNewMessage("");

      // Refresh messages list using query invalidation
      queryClient.invalidateQueries({ queryKey: ["communication-messages"] });
    } catch (error) {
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
