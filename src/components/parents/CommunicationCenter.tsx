import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client.ts";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { MessageSquare, Send, Phone, Mail, MessageCircle, Clock, CheckCircle } from "lucide-react";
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

  const mockMessages: Message[] = messages || [
    {
      id: "1",
      type: "sms",
      content: "Reminder: Parent-teacher meeting tomorrow at 2:00 PM",
      timestamp: "2024-01-15 10:30 AM",
      status: "sent",
      sender: "School Administration",
    },
    {
      id: "2",
      type: "email",
      content: "Your child's progress report is ready for review",
      timestamp: "2024-01-14 3:45 PM",
      status: "delivered",
      sender: "Academic Office",
    },
    {
      id: "3",
      type: "whatsapp",
      content: "Fee payment reminder: Outstanding balance of KES 15,000",
      timestamp: "2024-01-13 9:15 AM",
      status: "read",
      sender: "Finance Office",
    },
    {
      id: "4",
      type: "sms",
      content: "School will be closed on Friday for maintenance",
      timestamp: "2024-01-12 2:20 PM",
      status: "sent",
      sender: "School Administration",
    },
  ];

  const getMessageIcon = (type: string) => {
    switch (type) {
      case "sms":
        return <Phone className="h-4 w-4 text-blue-500" />;
      case "email":
        return <Mail className="h-4 w-4 text-green-500" />;
      case "whatsapp":
        return <MessageCircle className="h-4 w-4 text-green-600" />;
      default:
        return <MessageSquare className="h-4 w-4" />;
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
        return <Clock className="h-4 w-4 text-muted-foreground" />;
      case "delivered":
        return <CheckCircle className="h-4 w-4 text-blue-500" />;
      case "read":
        return <CheckCircle className="h-4 w-4 text-green-500" />;
      default:
        return null;
    }
  };

  const handleSendMessage = async () => {
    if (!newMessage.trim()) return;

    try {
      // Feature not yet implemented - button should be disabled
      toast.warning(
        "Direct messaging is currently unavailable. Please contact the school office directly for urgent matters.",
        { duration: 7000 }
      );
      setNewMessage("");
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
                  <MessageSquare className="h-4 w-4 text-primary" />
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
                  <CheckCircle className="h-4 w-4 text-success" />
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
                  <Clock className="h-4 w-4 text-warning" />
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
                  <Send className="h-4 w-4 mr-2" />
                  Send Message
                </Button>
                <Button variant="outline">
                  <Phone className="h-4 w-4 mr-2" />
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
                  <MessageSquare className="h-8 w-8 mx-auto mb-2 opacity-50" />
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
