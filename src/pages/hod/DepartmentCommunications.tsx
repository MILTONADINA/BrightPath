/**
 * Department Communications - HOD
 * Message department staff and communicate with student guardians
 * 
 * Features:
 * - Send announcements to department staff
 * - Send messages to guardians of students in department subjects
 * - View communication history
 * - Filter by recipient type
 */

import { useState } from "react";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import ChatIcon from "@mui/icons-material/Chat";
import HowToRegIcon from "@mui/icons-material/HowToReg";
import MailIcon from "@mui/icons-material/Mail";
import PeopleIcon from "@mui/icons-material/People";
import SendIcon from "@mui/icons-material/Send";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PageHeader } from "@/components/shared/PageHeader";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { useAuth } from "@/contexts/AuthContext";
import { backendApi } from "@/lib/backend-api";
import { toast } from "sonner";
import { format } from "date-fns";

interface Announcement {
  id: string;
  title: string;
  content: string;
  target_audience: string;
  is_published: boolean;
  publish_at: string | null;
  created_at: string;
  profiles?: { full_name: string } | null;
}

const DepartmentCommunications = () => {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState("compose");
  const [composeOpen, setComposeOpen] = useState(false);
  const [formData, setFormData] = useState({
    title: "",
    content: "",
    target: "staff" as "staff" | "parents" | "all",
  });

  // Get HOD's department
  const { data: hodDepartment } = useQuery({
    queryKey: ["hod-department", profile?.id],
    queryFn: async () => {
      if (!profile?.id) return null;

      // Get staff record
      const { data: staff } = await supabase
        .from("staff")
        .select("department_id, departments(id, name)")
        .eq("user_id", profile.id)
        .maybeSingle();

      return staff?.departments || null;
    },
    enabled: !!profile?.id,
  });

  // Get department staff count
  const { data: staffCount } = useQuery({
    queryKey: ["department-staff-count", hodDepartment?.id],
    queryFn: async () => {
      if (!hodDepartment?.id) return 0;

      const { count } = await supabase
        .from("staff")
        .select("id", { count: "exact", head: true })
        .eq("department_id", hodDepartment.id);

      return count || 0;
    },
    enabled: !!hodDepartment?.id,
  });

  // Get announcements sent by this HOD
  const { data: announcements, isLoading } = useQuery({
    queryKey: ["department-announcements", profile?.id, profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.id || !profile?.tenant_id) return [];

      const { data, error } = await supabase
        .from("announcements")
        .select(`
          id,
          title,
          content,
          target_audience,
          is_published,
          publish_at,
          created_at,
          profiles:author_id(full_name)
        `)
        .eq("author_id", profile.id)
        .eq("tenant_id", profile.tenant_id)
        .order("created_at", { ascending: false })
        .limit(20);

      if (error) throw error;
      return (data || []) as Announcement[];
    },
    enabled: !!profile?.id && !!profile?.tenant_id,
  });

  // Send announcement mutation
  const sendMutation = useMutation({
    mutationFn: async (data: typeof formData) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      const targetAudience = data.target === "staff" ? "staff" : data.target === "parents" ? "parents" : "all";

      const { error } = await supabase.from("announcements").insert({
        tenant_id: profile.tenant_id,
        author_id: profile.id,
        title: data.title,
        content: data.content,
        target_audience: targetAudience,
        is_published: true,
        publish_at: new Date().toISOString(),
      });

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["department-announcements"] });
      setComposeOpen(false);
      setFormData({ title: "", content: "", target: "staff" });
      toast.success("Announcement sent successfully");
    },
    onError: (err: Error) => {
      toast.error(`Failed to send: ${err.message}`);
    },
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <LoadingSpinner />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <PageHeader
          title="Department Communications"
          description={`Communicate with ${hodDepartment?.name || "your department"} staff and guardians`}
        />
        <Button onClick={() => setComposeOpen(true)}>
          <SendIcon className="mr-2 h-4 w-4" />
          New Announcement
        </Button>
      </div>

      {/* Stats */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Department Staff
            </CardTitle>
            <PeopleIcon className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{staffCount || 0}</div>
            <p className="text-xs text-muted-foreground">
              {hodDepartment?.name || "Department"}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Messages Sent
            </CardTitle>
            <MailIcon className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{announcements?.length || 0}</div>
            <p className="text-xs text-muted-foreground">This term</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Latest Audience
            </CardTitle>
            <HowToRegIcon className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold capitalize">
              {announcements?.[0]?.target_audience || "-"}
            </div>
            <p className="text-xs text-muted-foreground">Last send</p>
          </CardContent>
        </Card>
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="compose" className="gap-2">
            <SendIcon className="h-4 w-4" />
            Quick Compose
          </TabsTrigger>
          <TabsTrigger value="history" className="gap-2">
            <AccessTimeIcon className="h-4 w-4" />
            History
          </TabsTrigger>
        </TabsList>

        <TabsContent value="compose">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ChatIcon className="h-5 w-5" />
                Quick Message
              </CardTitle>
              <CardDescription>
                Send a quick announcement to your department
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="quick-title">Subject</Label>
                <Input
                  id="quick-title"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  placeholder="Announcement subject"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="quick-content">Message</Label>
                <Textarea
                  id="quick-content"
                  value={formData.content}
                  onChange={(e) => setFormData({ ...formData, content: e.target.value })}
                  placeholder="Write your message here..."
                  rows={5}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="quick-target">Send To</Label>
                <Select
                  value={formData.target}
                  onValueChange={(value: "staff" | "parents" | "all") =>
                    setFormData({ ...formData, target: value })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="staff">Department Staff Only</SelectItem>
                    <SelectItem value="parents">Student Guardians</SelectItem>
                    <SelectItem value="all">All (Staff + Guardians)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <Button
                onClick={() => sendMutation.mutate(formData)}
                disabled={sendMutation.isPending || !formData.title || !formData.content}
                className="w-full"
              >
                {sendMutation.isPending ? "Sending..." : "Send Announcement"}
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="history">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <AccessTimeIcon className="h-5 w-5" />
                Communication History
              </CardTitle>
              <CardDescription>
                Previous announcements you've sent
              </CardDescription>
            </CardHeader>
            <CardContent>
              {announcements && announcements.length > 0 ? (
                <div className="space-y-4">
                  {announcements.map((announcement) => (
                    <div
                      key={announcement.id}
                      className="p-4 border rounded-lg"
                    >
                      <div className="flex items-start justify-between">
                        <div>
                          <h4 className="font-medium">{announcement.title}</h4>
                          <p className="text-sm text-muted-foreground mt-1 line-clamp-2">
                            {announcement.content}
                          </p>
                        </div>
                        <div className="flex gap-2">
                          <Badge variant="outline" className="capitalize">
                            {announcement.target_audience}
                          </Badge>
                          {announcement.is_published && (
                            <Badge variant="default">Sent</Badge>
                          )}
                        </div>
                      </div>
                      <p className="text-xs text-muted-foreground mt-2">
                        {format(new Date(announcement.created_at), "MMM d, yyyy 'at' h:mm a")}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-center py-8 text-muted-foreground">
                  No announcements sent yet
                </p>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Compose Dialog */}
      <Dialog open={composeOpen} onOpenChange={setComposeOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>New Announcement</DialogTitle>
            <DialogDescription>
              Send an announcement to your department
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="title">Subject</Label>
              <Input
                id="title"
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                placeholder="Announcement subject"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="content">Message</Label>
              <Textarea
                id="content"
                value={formData.content}
                onChange={(e) => setFormData({ ...formData, content: e.target.value })}
                placeholder="Write your message here..."
                rows={5}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="target">Recipients</Label>
              <Select
                value={formData.target}
                onValueChange={(value: "staff" | "parents" | "all") =>
                  setFormData({ ...formData, target: value })
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="staff">Department Staff Only</SelectItem>
                  <SelectItem value="parents">Student Guardians</SelectItem>
                  <SelectItem value="all">All (Staff + Guardians)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setComposeOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => sendMutation.mutate(formData)}
              disabled={sendMutation.isPending || !formData.title || !formData.content}
            >
              {sendMutation.isPending ? "Sending..." : "Send"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default DepartmentCommunications;
