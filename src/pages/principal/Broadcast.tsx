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
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { format } from "date-fns";

interface Announcement {
  id: string;
  title: string;
  content: string;
  target_audience: string;
  is_published: boolean;
  publish_at: string;
  created_at: string;
  priority: string | null;
}

const Broadcast = () => {
  const { profile, user } = useAuth();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState("compose");

  // Form state
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [targetAudience, setTargetAudience] = useState<string>("all");

  // Get recipient counts
  const { data: recipientCounts } = useQuery({
    queryKey: ["recipient-counts", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return { staff: 0, students: 0, parents: 0 };

      const [staffResult, studentsResult, parentsResult] = await Promise.all([
        supabase
          .from("staff")
          .select("id", { count: "exact", head: true })
          .eq("tenant_id", profile.tenant_id)
          .eq("status", "active"),
        supabase
          .from("students")
          .select("id", { count: "exact", head: true })
          .eq("tenant_id", profile.tenant_id)
          .eq("enrollment_status", "active"),
        supabase
          .from("guardians")
          .select("id", { count: "exact", head: true })
          .eq("tenant_id", profile.tenant_id),
      ]);

      return {
        staff: staffResult.count || 0,
        students: studentsResult.count || 0,
        parents: parentsResult.count || 0,
      };
    },
    enabled: !!profile?.tenant_id,
  });

  // Get recent announcements
  const { data: recentAnnouncements, isLoading: announcementsLoading } = useQuery({
    queryKey: ["recent-announcements", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];

      const { data, error } = await supabase
        .from("announcements")
        .select("id, title, content, target_audience, is_published, publish_at, created_at, priority")
        .eq("tenant_id", profile.tenant_id)
        .order("created_at", { ascending: false })
        .limit(10);

      if (error) throw error;
      return (data || []) as Announcement[];
    },
    enabled: !!profile?.tenant_id,
  });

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

      const now = new Date().toISOString();

      // Create announcement record
      const { error } = await supabase
        .from("announcements")
        .insert({
          tenant_id: profile.tenant_id,
          author_id: user.id,
          title: title.trim(),
          content: content.trim(),
          target_audience: targetAudience,
          is_published: true,
          publish_at: now,
          priority: "normal",
        });

      if (error) throw error;

      return { targetAudience };
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["recent-announcements"] });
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

  return (
    <div className="space-y-6">
      <PageHeader
        title="School-wide Broadcast"
        description="Send announcements to staff, students, and parents"
      />

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="compose" className="gap-2">
            <SendIcon className="h-4 w-4" />
            Compose
          </TabsTrigger>
          <TabsTrigger value="history" className="gap-2">
            <AccessTimeIcon className="h-4 w-4" />
            History
            {recentAnnouncements && recentAnnouncements.length > 0 && (
              <Badge variant="secondary" className="ml-1">{recentAnnouncements.length}</Badge>
            )}
          </TabsTrigger>
        </TabsList>

        {/* Compose Tab */}
        <TabsContent value="compose">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <NotificationsIcon className="h-5 w-5" />
                New Announcement
              </CardTitle>
              <CardDescription>
                Compose and send announcements to your school community
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Target Audience */}
              <div className="space-y-3">
                <Label>Target Audience</Label>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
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
                      onClick={() => setTargetAudience(option.value)}
                    >
                      <Checkbox checked={targetAudience === option.value} />
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <option.icon className="h-4 w-4" />
                          <span className="font-medium text-sm">{option.label}</span>
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {option.count} recipients
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Title */}
              <div className="space-y-2">
                <Label htmlFor="title">Title</Label>
                <Input
                  id="title"
                  placeholder="Enter announcement title..."
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>

              {/* Content */}
              <div className="space-y-2">
                <Label htmlFor="content">Message</Label>
                <Textarea
                  id="content"
                  placeholder="Type your announcement..."
                  rows={6}
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                />
              </div>

              {/* Send Button */}
              <div className="flex items-center justify-between pt-4 border-t">
                <div className="text-sm text-muted-foreground">
                  <span>Target: <strong>{getAudienceLabel(targetAudience)}</strong></span>
                </div>
                <Button
                  onClick={() => sendAnnouncementMutation.mutate()}
                  disabled={
                    sendAnnouncementMutation.isPending ||
                    !title.trim() ||
                    !content.trim()
                  }
                >
                  <SendIcon className="mr-2 h-4 w-4" />
                  {sendAnnouncementMutation.isPending ? "Sending..." : "Send Announcement"}
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* History Tab */}
        <TabsContent value="history">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <AccessTimeIcon className="h-5 w-5" />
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
                  <ErrorIcon className="h-4 w-4" />
                  <AlertDescription>
                    No announcements sent yet. Compose your first announcement above.
                  </AlertDescription>
                </Alert>
              ) : (
                <div className="space-y-3">
                  {recentAnnouncements.map((announcement) => (
                    <div key={announcement.id} className="p-4 border rounded-lg">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <h3 className="font-medium">{announcement.title}</h3>
                          <p className="text-sm text-muted-foreground mt-1 line-clamp-2">
                            {announcement.content}
                          </p>
                          <div className="flex items-center gap-2 mt-2 text-xs text-muted-foreground">
                            <span>{format(new Date(announcement.created_at), "MMM d, yyyy 'at' h:mm a")}</span>
                            <span>•</span>
                            <span>{getAudienceLabel(announcement.target_audience)}</span>
                          </div>
                        </div>
                        <Badge variant={announcement.is_published ? "default" : "secondary"}>
                          <CheckCircleIcon className="h-3 w-3 mr-1" />
                          {announcement.is_published ? "Published" : "Draft"}
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default Broadcast;
