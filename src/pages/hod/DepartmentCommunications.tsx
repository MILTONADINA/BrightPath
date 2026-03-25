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
import Box from "@mui/material/Box";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import ChatIcon from "@mui/icons-material/Chat";
import HowToRegIcon from "@mui/icons-material/HowToReg";
import MailIcon from "@mui/icons-material/Mail";
import PeopleIcon from "@mui/icons-material/People";
import SendIcon from "@mui/icons-material/Send";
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
import { format } from "date-fns";
import {
  useHODDepartmentInfo,
  useDepartmentStaffCount,
  useHODAnnouncements,
  useCreateHODAnnouncement,
} from "@/hooks/useHODCommunications";

const DepartmentCommunications = () => {
  const [activeTab, setActiveTab] = useState("compose");
  const [composeOpen, setComposeOpen] = useState(false);
  const [formData, setFormData] = useState({
    title: "",
    content: "",
    target: "staff" as "staff" | "parents" | "all",
  });

  // Use hooks instead of direct Supabase calls
  const { data: hodDepartment } = useHODDepartmentInfo();
  const { data: staffCount } = useDepartmentStaffCount(hodDepartment?.id);
  const { data: announcements, isLoading } = useHODAnnouncements();
  const sendMutation = useCreateHODAnnouncement();

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh' }}>
        <LoadingSpinner />
      </Box>
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <PageHeader
          title="Department Communications"
          description={`Communicate with ${hodDepartment?.name || "your department"} staff and guardians`}
        />
        <Button onClick={() => setComposeOpen(true)}>
          <SendIcon sx={{ mr: 1, height: 16, width: 16 }} />
          New Announcement
        </Button>
      </Box>

      {/* Stats */}
      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { md: 'repeat(3, 1fr)' } }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
              Department Staff
            </CardTitle>
            <PeopleIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{staffCount || 0}</Box>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
              {hodDepartment?.name || "Department"}
            </Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
              Messages Sent
            </CardTitle>
            <MailIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{announcements?.length || 0}</Box>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>This term</Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
              Latest Audience
            </CardTitle>
            <HowToRegIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, textTransform: 'capitalize' }}>
              {announcements?.[0]?.target_audience || "-"}
            </Box>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Last send</Box>
          </CardContent>
        </Card>
      </Box>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="compose" sx={{ gap: 1 }}>
            <SendIcon sx={{ height: 16, width: 16 }} />
            Quick Compose
          </TabsTrigger>
          <TabsTrigger value="history" sx={{ gap: 1 }}>
            <AccessTimeIcon sx={{ height: 16, width: 16 }} />
            History
          </TabsTrigger>
        </TabsList>

        <TabsContent value="compose">
          <Card>
            <CardHeader>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <ChatIcon sx={{ height: 20, width: 20 }} />
                Quick Message
              </CardTitle>
              <CardDescription>
                Send a quick announcement to your department
              </CardDescription>
            </CardHeader>
            <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="quick-title">Subject</Label>
                <Input
                  id="quick-title"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  placeholder="Announcement subject"
                />
              </Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="quick-content">Message</Label>
                <Textarea
                  id="quick-content"
                  value={formData.content}
                  onChange={(e) => setFormData({ ...formData, content: e.target.value })}
                  placeholder="Write your message here..."
                  rows={5}
                />
              </Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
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
              </Box>
              <Button
                onClick={() => sendMutation.mutate(formData)}
                disabled={sendMutation.isPending || !formData.title || !formData.content}
                sx={{ width: '100%' }}
              >
                {sendMutation.isPending ? "Sending..." : "Send Announcement"}
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="history">
          <Card>
            <CardHeader>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <AccessTimeIcon sx={{ height: 20, width: 20 }} />
                Communication History
              </CardTitle>
              <CardDescription>
                Previous announcements you've sent
              </CardDescription>
            </CardHeader>
            <CardContent>
              {announcements && announcements.length > 0 ? (
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  {announcements.map((announcement) => (
                    <Box
                      key={announcement.id}
                      sx={{ p: 2, border: 1, borderColor: 'divider', borderRadius: 1 }}
                    >
                      <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                        <Box>
                          <Box component="h4" sx={{ fontWeight: 500 }}>{announcement.title}</Box>
                          <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mt: 0.5, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                            {announcement.content}
                          </Box>
                        </Box>
                        <Box sx={{ display: 'flex', gap: 1 }}>
                          <Badge variant="outline" sx={{ textTransform: 'capitalize' }}>
                            {announcement.target_audience}
                          </Badge>
                          {announcement.is_published && (
                            <Badge variant="default">Sent</Badge>
                          )}
                        </Box>
                      </Box>
                      <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 1 }}>
                        {format(new Date(announcement.created_at), "MMM d, yyyy 'at' h:mm a")}
                      </Box>
                    </Box>
                  ))}
                </Box>
              ) : (
                <Box component="p" sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                  No announcements sent yet
                </Box>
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
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, py: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="title">Subject</Label>
              <Input
                id="title"
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                placeholder="Announcement subject"
              />
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="content">Message</Label>
              <Textarea
                id="content"
                value={formData.content}
                onChange={(e) => setFormData({ ...formData, content: e.target.value })}
                placeholder="Write your message here..."
                rows={5}
              />
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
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
            </Box>
          </Box>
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
    </Box>
  );
};

export default DepartmentCommunications;
