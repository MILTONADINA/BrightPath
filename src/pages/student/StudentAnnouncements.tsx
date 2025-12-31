/**
 * Student Announcements Page
 * View school announcements and messages
 */

import { useState, useMemo } from "react";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import ChatIcon from "@mui/icons-material/Chat";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import ErrorIcon from "@mui/icons-material/Error";
import NotificationsIcon from "@mui/icons-material/Notifications";
import PersonIcon from "@mui/icons-material/Person";
import PushPinIcon from "@mui/icons-material/PushPin";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { PageHeader } from "@/components/shared/PageHeader";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { format, formatDistanceToNow } from "date-fns";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface Announcement {
  id: string;
  subject: string;
  body: string;
  type: string;
  priority?: string;
  created_at: string;
  sent_at?: string;
  profiles?: {
    full_name: string;
  } | null;
}

interface Message {
  id: string;
  subject: string;
  body: string;
  created_at: string;
  read_at?: string;
  sender?: {
    full_name: string;
  } | null;
}

const StudentAnnouncements = () => {
  const { profile } = useAuth();
  const [selectedAnnouncement, setSelectedAnnouncement] = useState<Announcement | null>(null);
  const [detailDialogOpen, setDetailDialogOpen] = useState(false);

  // Get student ID
  const { data: studentData, isLoading: studentLoading } = useQuery({
    queryKey: ["student-for-announcements", profile?.id],
    queryFn: async () => {
      if (!profile?.id) return null;
      const { data, error } = await supabase
        .from("students")
        .select("id")
        .eq("profile_id", profile.id)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    enabled: !!profile?.id,
  });

  // Get announcements
  const { data: announcements, isLoading: announcementsLoading } = useQuery({
    queryKey: ["student-announcements", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];

      const { data, error } = await supabase
        .from("communications")
        .select(`
          id,
          subject,
          body,
          type,
          priority,
          created_at,
          sent_at,
          profiles:sender_id(full_name)
        `)
        .eq("tenant_id", profile.tenant_id)
        .eq("type", "announcement")
        .eq("status", "sent")
        .order("created_at", { ascending: false })
        .limit(50);

      if (error) throw error;
      return (data || []) as Announcement[];
    },
    enabled: !!profile?.tenant_id,
  });

  // Get messages for student
  const { data: messages, isLoading: messagesLoading } = useQuery({
    queryKey: ["student-messages", profile?.id, profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.id || !profile?.tenant_id) return [];

      const { data, error } = await supabase
        .from("communication_recipients")
        .select(`
          id,
          read_at,
          communications!inner(
            id,
            subject,
            body,
            created_at,
            type,
            profiles:sender_id(full_name)
          )
        `)
        .eq("recipient_id", profile.id)
        .eq("communications.tenant_id", profile.tenant_id)
        .neq("communications.type", "announcement")
        .order("communications.created_at", { ascending: false })
        .limit(50);

      if (error) throw error;

      return (data || []).map((r) => ({
        id: r.communications.id,
        subject: r.communications.subject,
        body: r.communications.body,
        created_at: r.communications.created_at,
        read_at: r.read_at,
        sender: r.communications.profiles,
      })) as Message[];
    },
    enabled: !!profile?.id && !!profile?.tenant_id,
  });

  const openAnnouncementDetail = (announcement: Announcement) => {
    setSelectedAnnouncement(announcement);
    setDetailDialogOpen(true);
  };

  const getPriorityBadge = (priority?: string) => {
    switch (priority) {
      case "urgent":
        return <Badge variant="destructive">Urgent</Badge>;
      case "high":
        return <Badge variant="default">High Priority</Badge>;
      case "normal":
        return <Badge variant="secondary">Normal</Badge>;
      default:
        return null;
    }
  };

  const isLoading = studentLoading || announcementsLoading || messagesLoading;
  const unreadCount = messages?.filter((m) => !m.read_at).length || 0;

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-64" />
        <div className="space-y-4">
          <Skeleton className="h-32" />
          <Skeleton className="h-32" />
          <Skeleton className="h-32" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Announcements & Messages"
        description="School announcements and messages from teachers"
      />

      {/* School Announcements */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <NotificationsIcon className="h-5 w-5" />
            School Announcements
          </CardTitle>
          <CardDescription>Important notices and updates from school</CardDescription>
        </CardHeader>
        <CardContent>
          {announcements && announcements.length > 0 ? (
            <div className="space-y-3">
              {announcements.map((announcement) => (
                <div
                  key={announcement.id}
                  className="p-4 border rounded-lg cursor-pointer hover:bg-accent/50 transition-colors"
                  onClick={() => openAnnouncementDetail(announcement)}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        {announcement.priority === "urgent" && (
                          <PushPinIcon className="h-4 w-4 text-destructive" />
                        )}
                        <h3 className="font-semibold truncate">{announcement.subject}</h3>
                        {getPriorityBadge(announcement.priority)}
                      </div>
                      <p className="text-sm text-muted-foreground line-clamp-2">
                        {announcement.body}
                      </p>
                      <div className="flex items-center gap-4 mt-2 text-xs text-muted-foreground">
                        {announcement.profiles?.full_name && (
                          <span className="flex items-center gap-1">
                            <PersonIcon className="h-3 w-3" />
                            {announcement.profiles.full_name}
                          </span>
                        )}
                        <span className="flex items-center gap-1">
                          <CalendarTodayIcon className="h-3 w-3" />
                          {formatDistanceToNow(new Date(announcement.created_at), { addSuffix: true })}
                        </span>
                      </div>
                    </div>
                    <ChevronRightIcon className="h-5 w-5 text-muted-foreground shrink-0" />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8 text-muted-foreground">
              <NotificationsIcon className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>No announcements yet</p>
              <p className="text-sm mt-2">School announcements will appear here</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Messages */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ChatIcon className="h-5 w-5" />
            Messages
            {unreadCount > 0 && (
              <Badge variant="default">{unreadCount} unread</Badge>
            )}
          </CardTitle>
          <CardDescription>Messages from teachers and school staff</CardDescription>
        </CardHeader>
        <CardContent>
          {messages && messages.length > 0 ? (
            <div className="space-y-3">
              {messages.map((message) => (
                <div
                  key={message.id}
                  className={`p-4 border rounded-lg ${
                    !message.read_at ? "bg-primary/5 border-primary/20" : ""
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <h3 className="font-semibold truncate">{message.subject}</h3>
                        {!message.read_at && (
                          <Badge variant="default" className="text-xs">New</Badge>
                        )}
                      </div>
                      <p className="text-sm text-muted-foreground line-clamp-2">
                        {message.body}
                      </p>
                      <div className="flex items-center gap-4 mt-2 text-xs text-muted-foreground">
                        {message.sender?.full_name && (
                          <span className="flex items-center gap-1">
                            <PersonIcon className="h-3 w-3" />
                            {message.sender.full_name}
                          </span>
                        )}
                        <span className="flex items-center gap-1">
                          <CalendarTodayIcon className="h-3 w-3" />
                          {formatDistanceToNow(new Date(message.created_at), { addSuffix: true })}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8 text-muted-foreground">
              <ChatIcon className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>No messages yet</p>
              <p className="text-sm mt-2">Messages from teachers will appear here</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Announcement Detail Dialog */}
      <Dialog open={detailDialogOpen} onOpenChange={setDetailDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          {selectedAnnouncement && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  {selectedAnnouncement.priority === "urgent" && (
                    <PushPinIcon className="h-5 w-5 text-destructive" />
                  )}
                  {selectedAnnouncement.subject}
                </DialogTitle>
                <DialogDescription>
                  <div className="flex items-center gap-4 mt-2">
                    {selectedAnnouncement.profiles?.full_name && (
                      <span className="flex items-center gap-1">
                        <PersonIcon className="h-4 w-4" />
                        {selectedAnnouncement.profiles.full_name}
                      </span>
                    )}
                    <span className="flex items-center gap-1">
                      <CalendarTodayIcon className="h-4 w-4" />
                      {format(new Date(selectedAnnouncement.created_at), "MMMM d, yyyy 'at' h:mm a")}
                    </span>
                  </div>
                </DialogDescription>
              </DialogHeader>
              <div className="py-4">
                {getPriorityBadge(selectedAnnouncement.priority)}
                <div className="mt-4 p-4 bg-muted rounded-lg whitespace-pre-wrap">
                  {selectedAnnouncement.body}
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default StudentAnnouncements;
