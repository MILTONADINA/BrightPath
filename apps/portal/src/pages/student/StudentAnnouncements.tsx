/**
 * Student Announcements Page
 * View school announcements and messages
 */

import { useState } from "react";
import { onActivate } from "@/lib/a11y/activate";
import Box from "@mui/material/Box";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import ChatIcon from "@mui/icons-material/Chat";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";

import NotificationsIcon from "@mui/icons-material/Notifications";
import PersonIcon from "@mui/icons-material/Person";
import PushPinIcon from "@mui/icons-material/PushPin";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

import { Skeleton } from "@/components/ui/skeleton";

import { PageHeader } from "@/components/shared/PageHeader";
import { ErrorState } from "@/components/shared/ErrorState";
import { useAuth } from "@/contexts/AuthContext";
import { studentPortalService } from "@/lib/api/student-portal";
import { getPriorityBadge } from "./studentAnnouncementsUtils";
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

  // Get announcements
  const {
    data: announcements,
    isLoading: announcementsLoading,
    error: announcementsError,
    refetch: refetchAnnouncements,
  } = useQuery({
    queryKey: ["student-announcements", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];
      return studentPortalService.getAnnouncements(profile.tenant_id);
    },
    enabled: !!profile?.tenant_id,
  });

  // Get messages for student
  const {
    data: messageFeed,
    isLoading: messagesLoading,
    error: messagesError,
    refetch: refetchMessages,
  } = useQuery({
    queryKey: ["student-messages", profile?.id, profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.id || !profile?.tenant_id) return { messages: [], unreadCount: 0 };
      const [messages, unreadCount] = await Promise.all([
        studentPortalService.getStudentMessages(profile.id, profile.tenant_id),
        studentPortalService.getStudentUnreadMessageCount(),
      ]);
      return { messages, unreadCount };
    },
    enabled: !!profile?.id && !!profile?.tenant_id,
  });

  const openAnnouncementDetail = (announcement: Announcement) => {
    setSelectedAnnouncement(announcement);
    setDetailDialogOpen(true);
  };

  const isLoading = announcementsLoading || messagesLoading;
  const messages = messageFeed?.messages;
  const unreadCount = messageFeed?.unreadCount ?? 0;

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <Skeleton sx={{ height: 32, width: 256 }} />
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Skeleton sx={{ height: 128 }} />
          <Skeleton sx={{ height: 128 }} />
          <Skeleton sx={{ height: 128 }} />
        </Box>
      </Box>
    );
  }

  const readError = announcementsError || messagesError;
  // INV-TRUTH-001: failed announcement/message reads are not genuine empty
  // feeds or a truthful zero-unread count.
  if (readError) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <PageHeader title="Announcements & Messages" description="Stay up to date with school news" />
        <ErrorState
          error={readError}
          retry={() => void Promise.all([refetchAnnouncements(), refetchMessages()])}
        />
      </Box>
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader
        title="Announcements & Messages"
        description="School announcements and messages from teachers"
      />

      {/* School Announcements */}
      <Card>
        <CardHeader>
          <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <NotificationsIcon sx={{ height: 20, width: 20 }} />
            School Announcements
          </CardTitle>
          <CardDescription>Important notices and updates from school</CardDescription>
        </CardHeader>
        <CardContent>
          {announcements && announcements.length > 0 ? (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
              {announcements.map((announcement: Announcement) => (
                <Box
                  key={announcement.id}
                  sx={{ p: 2, border: 1, borderColor: 'divider', borderRadius: 2, cursor: 'pointer', '&:hover': { bgcolor: 'action.hover' }, transition: 'background-color 0.2s' }}
                  onClick={() => openAnnouncementDetail(announcement)} role="button" tabIndex={0} onKeyDown={onActivate(() => { openAnnouncementDetail(announcement) })}>
                  <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 1 }}>
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5 }}>
                        {announcement.priority === "urgent" && (
                          <PushPinIcon sx={{ height: 16, width: 16 }} />
                        )}
                        <Box component="h3" sx={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{announcement.subject}</Box>
                        {getPriorityBadge(announcement.priority)}
                      </Box>
                      <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                        {announcement.body}
                      </Box>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mt: 1, fontSize: '0.75rem', color: 'text.secondary' }}>
                        {announcement.profiles?.full_name && (
                          <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                            <PersonIcon sx={{ height: 12, width: 12 }} />
                            {announcement.profiles.full_name}
                          </Box>
                        )}
                        <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                          <CalendarTodayIcon sx={{ height: 12, width: 12 }} />
                          {formatDistanceToNow(new Date(announcement.created_at), { addSuffix: true })}
                        </Box>
                      </Box>
                    </Box>
                    <ChevronRightIcon sx={{ height: 20, width: 20, color: "text.secondary" }} />
                  </Box>
                </Box>
              ))}
            </Box>
          ) : (
            <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
              <NotificationsIcon sx={{ height: 48, width: 48, mx: "auto", mb: 2, opacity: 0.5 }} />
              <p>No announcements yet</p>
              <Box component="p" sx={{ fontSize: '0.875rem', mt: 1 }}>School announcements will appear here</Box>
            </Box>
          )}
        </CardContent>
      </Card>

      {/* Messages */}
      <Card>
        <CardHeader>
          <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <ChatIcon sx={{ height: 20, width: 20 }} />
            Messages
            {unreadCount > 0 && (
              <Badge variant="default">{unreadCount} unread</Badge>
            )}
          </CardTitle>
          <CardDescription>Messages from teachers and school staff</CardDescription>
        </CardHeader>
        <CardContent>
          {messages && messages.length > 0 ? (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
              {messages.map((message: Message) => (
                <Box
                  key={message.id}
                  sx={{ p: 2, border: 1, borderColor: !message.read_at ? 'primary.light' : 'divider', borderRadius: 2, bgcolor: !message.read_at ? 'primary.50' : 'transparent' }}
                >
                  <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 1 }}>
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5 }}>
                        <Box component="h3" sx={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{message.subject}</Box>
                        {!message.read_at && (
                          <Badge variant="default" sx={{ fontSize: '0.75rem' }}>New</Badge>
                        )}
                      </Box>
                      <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                        {message.body}
                      </Box>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mt: 1, fontSize: '0.75rem', color: 'text.secondary' }}>
                        {message.sender?.full_name && (
                          <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                            <PersonIcon sx={{ height: 12, width: 12 }} />
                            {message.sender.full_name}
                          </Box>
                        )}
                        <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                          <CalendarTodayIcon sx={{ height: 12, width: 12 }} />
                          {formatDistanceToNow(new Date(message.created_at), { addSuffix: true })}
                        </Box>
                      </Box>
                    </Box>
                  </Box>
                </Box>
              ))}
            </Box>
          ) : (
            <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
              <ChatIcon sx={{ height: 48, width: 48, mx: "auto", mb: 2, opacity: 0.5 }} />
              <p>No messages yet</p>
              <Box component="p" sx={{ fontSize: '0.875rem', mt: 1 }}>Messages from teachers will appear here</Box>
            </Box>
          )}
        </CardContent>
      </Card>

      {/* Announcement Detail Dialog */}
      <Dialog open={detailDialogOpen} onOpenChange={setDetailDialogOpen}>
        <DialogContent sx={{ maxWidth: 672, maxHeight: '80vh', overflowY: 'auto' }}>
          {selectedAnnouncement && (
            <>
              <DialogHeader>
                <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  {selectedAnnouncement.priority === "urgent" && (
                    <PushPinIcon sx={{ height: 20, width: 20 }} />
                  )}
                  {selectedAnnouncement.subject}
                </DialogTitle>
                <DialogDescription>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mt: 1 }}>
                    {selectedAnnouncement.profiles?.full_name && (
                      <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                        <PersonIcon sx={{ height: 16, width: 16 }} />
                        {selectedAnnouncement.profiles.full_name}
                      </Box>
                    )}
                    <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                      <CalendarTodayIcon sx={{ height: 16, width: 16 }} />
                      {format(new Date(selectedAnnouncement.created_at), "MMMM d, yyyy 'at' h:mm a")}
                    </Box>
                  </Box>
                </DialogDescription>
              </DialogHeader>
              <Box sx={{ py: 2 }}>
                {getPriorityBadge(selectedAnnouncement.priority)}
                <Box sx={{ mt: 2, p: 2, bgcolor: 'action.hover', borderRadius: 2, whiteSpace: 'pre-wrap' }}>
                  {selectedAnnouncement.body}
                </Box>
              </Box>
            </>
          )}
        </DialogContent>
      </Dialog>
    </Box>
  );
};

export default StudentAnnouncements;
