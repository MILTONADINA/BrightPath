/**
 * Principal Broadcast Page
 * Organization-wide messaging for announcements
 *
 * Features:
 * - Send announcements to staff, students, or parents (via target_audience)
 * - Uses announcements table with proper schema
 * - Tracks publish status
 */

import { useState } from "react";
import { onActivate } from "@/lib/a11y/activate";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ErrorIcon from "@mui/icons-material/Error";
import HowToRegIcon from "@mui/icons-material/HowToReg";
import NotificationsIcon from "@mui/icons-material/Notifications";
import PeopleIcon from "@mui/icons-material/People";
import SchoolIcon from "@mui/icons-material/School";
import SendIcon from "@mui/icons-material/Send";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PageHeader } from "@/components/shared/PageHeader";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { ErrorState } from "@/components/shared/ErrorState";
import { useAuth } from "@/contexts/AuthContext";
import { principalPortalService } from "@/lib/api/principal-portal";
import { toast } from "sonner";
import { format } from "date-fns";
import Box from "@mui/material/Box";

const Broadcast = () => {
  const { profile, user } = useAuth();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState("compose");

  // Form state
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [targetAudience, setTargetAudience] = useState<string>("all");

  // Get recipient counts
  const { data: recipientCounts, error: recipientCountsError, refetch: refetchRecipientCounts } = useQuery({
    queryKey: ["recipient-counts", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return { staff: 0, students: 0, parents: 0 };
      return principalPortalService.getRecipientCounts(profile.tenant_id);
    },
    enabled: !!profile?.tenant_id,
  });

  // Get recent announcements
  const { data: recentAnnouncementsRaw, isLoading: announcementsLoading, error: announcementsError, refetch: refetchAnnouncements } = useQuery({
    queryKey: ["recent-announcements", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];
      return principalPortalService.getRecentAnnouncements(profile.tenant_id);
    },
    enabled: !!profile?.tenant_id,
  });
  // Never let the page crash on a non-array (e.g. if the fetch returned an
  // error envelope instead of an array): `.map` must always have an array.
  const recentAnnouncements = Array.isArray(recentAnnouncementsRaw)
    ? recentAnnouncementsRaw
    : [];

  // Send announcement mutation
  const sendAnnouncementMutation = useMutation({
    mutationFn: async () => {
      if (!profile?.tenant_id || !user?.id) {
        throw new Error("Not authenticated");
      }
      if (!title.trim()) {
        throw new Error("Title is required");
      }
      if (!content.trim()) {
        throw new Error("Content is required");
      }
      await principalPortalService.sendAnnouncement(
        profile.tenant_id,
        user.id,
        title,
        content,
        targetAudience
      );
      return { targetAudience };
    },
    onSuccess: async (data) => {
      await queryClient.invalidateQueries({ queryKey: ["recent-announcements"] });
      setTitle("");
      setContent("");
      setTargetAudience("all");
      toast.success(`Announcement sent to ${data.targetAudience}`);
      setActiveTab("history");
    },
    onError: (err: Error) => {
      toast.error(err.message);
    },
  });

  const getAudienceLabel = (audience: string) => {
    switch (audience) {
      case "staff": return "Staff Only";
      case "students": return "Students Only";
      case "parents": return "Parents/Guardians Only";
      case "all": return "Everyone";
      default: return audience;
    }
  };

  const totalRecipients =
    (recipientCounts?.staff || 0) +
    (recipientCounts?.students || 0) +
    (recipientCounts?.parents || 0);

  // INV-TRUTH-001: recipient/history outages are not zero recipients or an
  // empty announcement history. Error must render before either data branch.
  const readError = recipientCountsError ?? announcementsError;
  if (readError) return <ErrorState error={readError} title="Failed to load broadcast data" retry={() => { void refetchRecipientCounts(); void refetchAnnouncements(); }} />;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader
        title="School-wide Broadcast"
        description="Send announcements to staff, students, and parents"
      />

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList sx={{ display: 'grid', width: '100%', gridTemplateColumns: 'repeat(2, 1fr)' }}>
          <TabsTrigger value="compose" sx={{ gap: 1 }}>
            <SendIcon sx={{ height: 16, width: 16 }} />
            Compose
          </TabsTrigger>
          <TabsTrigger value="history" sx={{ gap: 1 }}>
            <AccessTimeIcon sx={{ height: 16, width: 16 }} />
            History
            {recentAnnouncements && recentAnnouncements.length > 0 && (
              <Badge variant="secondary" sx={{ ml: 0.5 }}>{recentAnnouncements.length}</Badge>
            )}
          </TabsTrigger>
        </TabsList>

        {/* Compose Tab */}
        <TabsContent value="compose">
          <Card>
            <CardHeader>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <NotificationsIcon sx={{ height: 20, width: 20 }} />
                New Announcement
              </CardTitle>
              <CardDescription>
                Compose and send announcements to your school community
              </CardDescription>
            </CardHeader>
            <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
              {/* Target Audience */}
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                <Label>Target Audience</Label>
                <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', md: 'repeat(4, 1fr)' }, gap: 1.5 }}>
                  {[
                    { value: "all", label: "Everyone", icon: PeopleIcon, count: totalRecipients },
                    { value: "staff", label: "Staff", icon: HowToRegIcon, count: recipientCounts?.staff || 0 },
                    { value: "students", label: "Students", icon: SchoolIcon, count: recipientCounts?.students || 0 },
                    { value: "parents", label: "Parents", icon: PeopleIcon, count: recipientCounts?.parents || 0 },
                  ].map((option) => (
                    <div
                      key={option.value}
                      className={`flex items-center gap-3 p-4 border rounded-lg cursor-pointer transition-colors ${targetAudience === option.value ? "bg-primary/5 border-primary" : "hover:bg-accent/50"
                        }`}
                      onClick={() => setTargetAudience(option.value)} role="button" tabIndex={0} onKeyDown={onActivate(() => { setTargetAudience(option.value) })}>
                      <Checkbox checked={targetAudience === option.value} />
                      <Box sx={{ flex: 1 }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          <option.icon sx={{ height: 16, width: 16 }} />
                          <Box component="span" sx={{ fontWeight: 500, fontSize: '0.875rem' }}>{option.label}</Box>
                        </Box>
                        <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                          {option.count} recipients
                        </Box>
                      </Box>
                    </div>
                  ))}
                </Box>
              </Box>

              {/* Title */}
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="title">Title</Label>
                <Input
                  id="title"
                  placeholder="Enter announcement title..."
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </Box>

              {/* Content */}
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="content">Message</Label>
                <Textarea
                  id="content"
                  placeholder="Type your announcement..."
                  rows={6}
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                />
              </Box>

              {/* Send Button */}
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', pt: 2, borderTop: 1, borderColor: 'divider' }}>
                <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                  <span>Target: <strong>{getAudienceLabel(targetAudience)}</strong></span>
                </Box>
                <Button
                  onClick={() => sendAnnouncementMutation.mutate()}
                  disabled={
                    sendAnnouncementMutation.isPending ||
                    !title.trim() ||
                    !content.trim()
                  }
                >
                  <SendIcon sx={{ mr: 1, height: 16, width: 16 }} />
                  {sendAnnouncementMutation.isPending ? "Sending..." : "Send Announcement"}
                </Button>
              </Box>
            </CardContent>
          </Card>
        </TabsContent>

        {/* History Tab */}
        <TabsContent value="history">
          <Card>
            <CardHeader>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <AccessTimeIcon sx={{ height: 20, width: 20 }} />
                Recent Announcements
              </CardTitle>
              <CardDescription>
                View previously sent announcements
              </CardDescription>
            </CardHeader>
            <CardContent>
              {announcementsLoading ? (
                <LoadingSpinner />
              ) : !recentAnnouncements || recentAnnouncements.length === 0 ? (
                <Alert>
                  <ErrorIcon sx={{ height: 16, width: 16 }} />
                  <AlertDescription>
                    No announcements sent yet. Compose your first announcement above.
                  </AlertDescription>
                </Alert>
              ) : (
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                  {recentAnnouncements.map((announcement) => (
                    <Box key={announcement.id} sx={{ p: 2, border: 1, borderColor: 'divider', borderRadius: '8px' }}>
                      <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                        <Box sx={{ flex: 1 }}>
                          <Box component="h3" sx={{ fontWeight: 500 }}>{announcement.title}</Box>
                          <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mt: 0.5, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                            {announcement.content}
                          </Box>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 1, fontSize: '0.75rem', color: 'text.secondary' }}>
                            <span>{format(new Date(announcement.created_at), "MMM d, yyyy 'at' h:mm a")}</span>
                            <span>•</span>
                            <span>{getAudienceLabel(announcement.target_audience)}</span>
                          </Box>
                        </Box>
                        <Badge variant={announcement.is_published ? "default" : "secondary"}>
                          <CheckCircleIcon sx={{ height: 12, width: 12, mr: 0.5 }} />
                          {announcement.is_published ? "Published" : "Draft"}
                        </Badge>
                      </Box>
                    </Box>
                  ))}
                </Box>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </Box>
  );
};

export default Broadcast;
