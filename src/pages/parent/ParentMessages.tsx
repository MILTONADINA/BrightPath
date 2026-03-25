/**
 * Parent Send Message Flow
 * Matches specification: Recipient selector (Principal/Class Teacher/Subject Teachers),
 * subject line, message body, priority, send and view thread
 */

import { useState, useEffect } from "react";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import ChatIcon from "@mui/icons-material/Chat";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ErrorIcon from "@mui/icons-material/Error";
import MailIcon from "@mui/icons-material/Mail";
import PeopleIcon from "@mui/icons-material/People";
import PersonIcon from "@mui/icons-material/Person";
import SchoolIcon from "@mui/icons-material/School";
import SendIcon from "@mui/icons-material/Send";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/shared/PageHeader";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { useAuth } from "@/contexts/AuthContext";
import { useChildrenForParent } from "@/hooks/useStudents";
import { useMessages } from "@/hooks/useMessages";
import { studentPortalService } from "@/lib/api/student-portal";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "sonner";
import { format } from "date-fns";
import Box from "@mui/material/Box";

type RecipientType = "principal" | "class_teacher" | "subject_teacher";
type Priority = "low" | "normal" | "high" | "urgent";

interface MessageThread {
  id: string;
  subject: string;
  body: string;
  priority: string;
  created_at: string;
  sender_id: string;
  recipient_id: string;
  sender_name: string;
  recipient_name: string;
  status: string;
  thread_id?: string;
}

interface MessageRecord {
    id: string;
    subject?: string;
    body?: string;
    priority?: string;
    created_at?: string;
    sender_id?: string;
    status?: string;
    users?: { first_name?: string; last_name?: string };
    message_recipients?: Array<{ recipient_id?: string; users?: { first_name?: string; last_name?: string } }>;
}

export default function ParentMessages() {
  const { profile } = useAuth();
  // queryClient intentionally unused - kept for potential future cache invalidation
  const _queryClient = useQueryClient();
  const { data: children, isLoading: childrenLoading } = useChildrenForParent(profile?.id || "");
  const [selectedChildId, setSelectedChildId] = useState<string | undefined>(undefined);
  const [recipientType, setRecipientType] = useState<RecipientType>("principal");
  const [selectedSubjectTeacherId, setSelectedSubjectTeacherId] = useState<string>("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [priority, setPriority] = useState<Priority>("normal");
  // Hook replaces local state for sending
  const { messages: messageThreads, isLoading: threadsLoading, sendMessage, isSending } = useMessages();
  const [selectedThread, setSelectedThread] = useState<MessageThread | null>(null);
  const [viewThreadDialogOpen, setViewThreadDialogOpen] = useState(false);

  // Auto-select first child
  useEffect(() => {
    if (children && children.length > 0 && !selectedChildId) {
      setSelectedChildId(children[0].id);
    }
  }, [children, selectedChildId]);

  // Get student's class and teachers
  const { data: studentClassInfo, isLoading: classInfoLoading } = useQuery({
    queryKey: ["student-class-info", selectedChildId],
    queryFn: async () => {
      if (!selectedChildId || !profile?.school_id) return null;
      return studentPortalService.getStudentClassInfo(selectedChildId, profile.school_id);
    },
    enabled: !!selectedChildId && !!profile?.school_id,
  });


  // Get principal
  const { data: principal, isLoading: principalLoading } = useQuery({
    queryKey: ["principal", profile?.school_id],
    queryFn: async () => {
      if (!profile?.school_id) return null;
      return studentPortalService.getSchoolPrincipal(profile.school_id);
    },
    enabled: !!profile?.school_id,
  });

  // Map messages to threads format
  // Note: Backend might need to filtering adjustments if we only want "threads" relevant to child
  // For now we use the flat messages structure from hook
  const mappedThreads = (messageThreads as MessageRecord[] | undefined)?.map(msg => ({
    id: msg.id,
    subject: msg.subject,
    body: msg.body,
    priority: msg.priority || "normal",
    created_at: msg.created_at,
    sender_id: msg.sender_id,
    recipient_id: msg.message_recipients?.[0]?.recipient_id, // Basic assumption
    sender_name: msg.users?.first_name ? `${msg.users.first_name} ${msg.users.last_name}` : "Unknown",
    recipient_name: msg.message_recipients?.[0]?.users?.first_name
      ? `${msg.message_recipients[0].users.first_name} ${msg.message_recipients[0].users.last_name}`
      : "Unknown",
    status: msg.status || 'sent',
    thread_id: undefined,
  })) || [];

  const handleSend = () => {
    if (!subject.trim() || !body.trim()) {
      toast.error("Please fill in subject and message");
      return;
    }

    if (!profile?.id) {
      toast.error("User profile not found");
      return;
    }

    // Determine recipient based on type
    let recipientId: string | null = null;

    if (recipientType === "principal") {
      recipientId = principal?.id || null;
    } else if (recipientType === "class_teacher") {
      recipientId = studentClassInfo?.classTeacher?.id || null;
    } else if (recipientType === "subject_teacher") {
      recipientId = selectedSubjectTeacherId || null;
    }

    if (!recipientId) {
      toast.error(`Recipient not found. Please select a valid ${recipientType.replace("_", " ")}.`);
      return;
    }

    sendMessage({
      subject,
      body,
      recipients: [recipientId], // Send as array
      recipient_type: 'individual',
      priority,
      status: 'sent'
    }, {
      onSuccess: () => {
        setSubject("");
        setBody("");
        setPriority("normal");
        setSelectedSubjectTeacherId("");
        // Hook handles invalidation/toast
      }
    });
  };

  const isLoading = childrenLoading || classInfoLoading || principalLoading || threadsLoading;

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh' }}>
        <LoadingSpinner />
      </Box>
    );
  }

  const getRecipientName = () => {
    if (recipientType === "principal") {
      return principal?.name || "Principal";
    } else if (recipientType === "class_teacher") {
      return studentClassInfo?.classTeacher?.name || "Class Teacher";
    } else if (recipientType === "subject_teacher") {
      const teacher = studentClassInfo?.subjectTeachers.find((t: { id: string; name: string; subject: string }) => t.id === selectedSubjectTeacherId);
      return teacher ? `${teacher.name} (${teacher.subject})` : "Subject Teacher";
    }
    return "Recipient";
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case "urgent":
        return "destructive";
      case "high":
        return "default";
      case "normal":
        return "secondary";
      case "low":
        return "outline";
      default:
        return "outline";
    }
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader
        title="Messages"
        description="Communicate with teachers and principal"
      />

      {/* Child Selector */}
      {children && children.length > 1 && (
        <Card>
          <CardHeader>
            <CardTitle>Select Child</CardTitle>
            <CardDescription>Send messages about a specific child</CardDescription>
          </CardHeader>
          <CardContent>
            <Select value={selectedChildId || ""} onValueChange={setSelectedChildId}>
              <SelectTrigger sx={{ minHeight: '44px' }}>
                <SelectValue placeholder="Select a child" />
              </SelectTrigger>
              <SelectContent>
                {children.map((child) => (
                  <SelectItem key={child.id} value={child.id}>
                    {child.profiles?.full_name} ({child.admission_number})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </CardContent>
        </Card>
      )}

      <Box sx={{ gridTemplateColumns: { md: 'repeat(2, 1fr)' } ,  display: 'grid', gap: 3 }}>
        {/* Compose Message */}
        <Card>
          <CardHeader>
            <CardTitle>Compose Message</CardTitle>
            <CardDescription>Send a message to school staff</CardDescription>
          </CardHeader>
          <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {/* Recipient Selection */}
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label>Recipient *</Label>
              <Select value={recipientType} onValueChange={(v) => setRecipientType(v as RecipientType)}>
                <SelectTrigger sx={{ minHeight: '44px' }}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="principal">
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <PersonIcon sx={{ height: 16, width: 16 }} />
                      Principal
                    </Box>
                  </SelectItem>
                  <SelectItem value="class_teacher">
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <PeopleIcon sx={{ height: 16, width: 16 }} />
                      Class Teacher
                    </Box>
                  </SelectItem>
                  <SelectItem value="subject_teacher">
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <SchoolIcon sx={{ height: 16, width: 16 }} />
                      Subject Teacher
                    </Box>
                  </SelectItem>
                </SelectContent>
              </Select>
            </Box>

            {/* Subject Teacher Selection */}
            {recipientType === "subject_teacher" && (
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label>Select Subject Teacher *</Label>
                <Select value={selectedSubjectTeacherId} onValueChange={setSelectedSubjectTeacherId}>
                  <SelectTrigger sx={{ minHeight: '44px' }}>
                    <SelectValue placeholder="Select a subject teacher" />
                  </SelectTrigger>
                  <SelectContent>
                    {studentClassInfo?.subjectTeachers.map((teacher: { id: string; name: string; subject: string }) => (
                      <SelectItem key={teacher.id} value={teacher.id}>
                        {teacher.name} - {teacher.subject}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Box>
            )}

            {/* Recipient Info */}
            <Box sx={{ p: 1.5, bgcolor: 'action.hover', borderRadius: '8px' }}>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>To:</Box>
              <Box component="p" sx={{ fontWeight: 500 }}>{getRecipientName()}</Box>
              {recipientType === "class_teacher" && studentClassInfo?.className && (
                <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Class: {studentClassInfo.className}</Box>
              )}
            </Box>

            {/* Subject */}
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label>Subject *</Label>
              <Input
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Enter message subject"
                sx={{ minHeight: '44px' }}
              />
            </Box>

            {/* Message Body */}
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label>Message *</Label>
              <Textarea
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Type your message here..."
                rows={8}
                sx={{ minHeight: '200px' }}
              />
            </Box>

            {/* Priority */}
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label>Priority</Label>
              <Select value={priority} onValueChange={(v) => setPriority(v as Priority)}>
                <SelectTrigger sx={{ minHeight: '44px' }}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="low">Low</SelectItem>
                  <SelectItem value="normal">Normal</SelectItem>
                  <SelectItem value="high">High</SelectItem>
                  <SelectItem value="urgent">Urgent</SelectItem>
                </SelectContent>
              </Select>
            </Box>

            {/* Send Button */}
            <Button
              onClick={handleSend}
              disabled={isSending || !subject.trim() || !body.trim() || (recipientType === "subject_teacher" && !selectedSubjectTeacherId)}
              sx={{ width: '100%', minHeight: '44px' }}
              size="lg"
            >
              {isSending ? (
                <>
                  <AccessTimeIcon sx={{ mr: 1, height: 16, width: 16, animation: 'spin 1s linear infinite' }} />
                  Sending...
                </>
              ) : (
                <>
                  <SendIcon sx={{ mr: 1, height: 16, width: 16 }} />
                  Send Message
                </>
              )}
            </Button>
          </CardContent>
        </Card>

        {/* Message Threads */}
        <Card>
          <CardHeader>
            <CardTitle>Message Threads</CardTitle>
            <CardDescription>Your conversation history</CardDescription>
          </CardHeader>
          <CardContent>
            {!mappedThreads || mappedThreads.length === 0 ? (
              <Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>
                <ChatIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.5 }} />
                <p>No messages yet</p>
                <Box component="p" sx={{ fontSize: '0.875rem', mt: 1 }}>Start a conversation by sending a message</Box>
              </Box>
            ) : (
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                {mappedThreads.map((thread) => (
                  <Card
                    key={thread.id}
                    className="hover:bg-accent/50" sx={{ cursor: 'pointer', transition: 'color 150ms, background-color 150ms' }}
                    onClick={() => {
                      setSelectedThread(thread);
                      setViewThreadDialogOpen(true);
                    }}
                  >
                    <CardContent sx={{ p: 2 }}>
                      <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 1 }}>
                        <Box sx={{ flex: 1, minWidth: 0 }}>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5 }}>
                            <Box component="p" sx={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{thread.subject}</Box>
                            <Badge variant={getPriorityColor(thread.priority)} sx={{ flexShrink: 0 }}>
                              {thread.priority}
                            </Badge>
                          </Box>
                          <Box component="p" className="line-clamp-2" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                            {thread.body}
                          </Box>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mt: 1, fontSize: '0.75rem', color: 'text.secondary' }}>
                            <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                              {thread.sender_id === profile?.id ? (
                                <>
                                  <SendIcon sx={{ height: 12, width: 12 }} />
                                  To: {thread.recipient_name}
                                </>
                              ) : (
                                <>
                                  <MailIcon sx={{ height: 12, width: 12 }} />
                                  From: {thread.sender_name}
                                </>
                              )}
                            </Box>
                            <span>{format(new Date(thread.created_at), "MMM d, yyyy")}</span>
                          </Box>
                        </Box>
                        <Badge variant="outline" sx={{ flexShrink: 0 }}>
                          {thread.status}
                        </Badge>
                      </Box>
                    </CardContent>
                  </Card>
                ))}
              </Box>
            )}
          </CardContent>
        </Card>
      </Box>

      {/* View Thread Dialog */}
      <Dialog open={viewThreadDialogOpen} onOpenChange={setViewThreadDialogOpen}>
        <DialogContent sx={{ maxWidth: '2xl', maxHeight: '90vh', overflowY: 'auto' }}>
          <DialogHeader>
            <DialogTitle>{selectedThread?.subject}</DialogTitle>
            <DialogDescription>
              {selectedThread && (
                <>
                  {selectedThread.sender_id === profile?.id
                    ? `To: ${selectedThread.recipient_name}`
                    : `From: ${selectedThread.sender_name}`}
                  {" • "}
                  {selectedThread.created_at && format(new Date(selectedThread.created_at), "MMM d, yyyy 'at' h:mm a")}
                </>
              )}
            </DialogDescription>
          </DialogHeader>
          {selectedThread && (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <Badge variant={getPriorityColor(selectedThread.priority)}>
                  {selectedThread.priority}
                </Badge>
                <Badge variant="outline">{selectedThread.status}</Badge>
              </Box>
              <Box sx={{ p: 2, bgcolor: 'action.hover', borderRadius: '8px' }}>
                <Box component="p" sx={{ whiteSpace: 'pre-wrap' }}>{selectedThread.body}</Box>
              </Box>
            </Box>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setViewThreadDialogOpen(false)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Box>
  );
}
