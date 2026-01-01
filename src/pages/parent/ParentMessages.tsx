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
import { useMessages } from "@/hooks/use-messages";
import { supabase } from "@/integrations/supabase/client";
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
  const queryClient = useQueryClient();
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

      // Get student's enrollment
      const { data: enrollment } = await supabase
        .from("student_enrollments")
        .select(`
          class_id,
          classes(
            id,
            name,
            class_teacher_id,
            profiles:class_teacher_id(
              id,
              full_name,
              email
            )
          )
        `)
        .eq("student_id", selectedChildId)
        .eq("status", "active")
        .maybeSingle();

      if (!enrollment) return null;

      // Get subject teachers for this class via timetable_entries
      // teacher_id in timetable_entries references staff.id
      const { data: timetable } = await supabase
        .from("timetable_entries")
        .select(`
          teacher_id,
          subjects(
            name,
            code
          ),
          staff!inner(
            id,
            user_id,
            profiles(
              id,
              full_name,
              email
            )
          )
        `)
        .eq("class_section_id", enrollment.class_section_id);

      type TimetableEntry = {
        teacher_id?: string | null;
        staff?: {
          id: string;
          user_id?: string | null;
          profiles?: { id?: string; full_name?: string; email?: string } | null;
        } | null;
        subjects?: { name?: string; code?: string } | null;
      };
      type TeacherInfo = {
        id: string;
        name: string;
        email: string;
        subject: string;
      };
      const subjectTeachers: TeacherInfo[] = (timetable as TimetableEntry[] | null)
        ?.filter((entry: TimetableEntry) => entry.teacher_id && entry.staff?.profiles)
        .map((entry: TimetableEntry) => ({
          id: entry.staff!.profiles!.id || entry.staff!.user_id || entry.teacher_id!,
          name: entry.staff!.profiles!.full_name || "Unknown",
          email: entry.staff!.profiles!.email || "",
          subject: entry.subjects?.name || "Unknown",
        })) || [];

      // Get unique subject teachers
      const uniqueTeachers = Array.from(
        new Map(subjectTeachers.map((t: TeacherInfo) => [t.id, t])).values()
      );

      return {
        classTeacher: enrollment.classes?.profiles
          ? {
            id: enrollment.classes.profiles.id,
            name: enrollment.classes.profiles.full_name,
            email: enrollment.classes.profiles.email,
          }
          : null,
        subjectTeachers: uniqueTeachers,
        className: enrollment.classes?.name || "Unknown",
      };
    },
    enabled: !!selectedChildId && !!profile?.school_id,
  });


  // Get principal
  const { data: principal, isLoading: principalLoading } = useQuery({
    queryKey: ["principal", profile?.school_id],
    queryFn: async () => {
      if (!profile?.school_id) return null;

      const { data } = await supabase
        .from("user_roles")
        .select(`
          user_id,
          profiles:user_id(
            id,
            full_name,
            email
          )
        `)
        .eq("role", "principal")
        .eq("school_id", profile.school_id)
        .maybeSingle();

      return data?.profiles
        ? {
          id: data.profiles.id,
          name: data.profiles.full_name,
          email: data.profiles.email,
        }
        : null;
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
      <div className="flex items-center justify-center min-h-screen">
        <LoadingSpinner />
      </div>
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
    <div className="space-y-6">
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
              <SelectTrigger className="min-h-[44px]">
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

      <div className="grid gap-6 md:grid-cols-2">
        {/* Compose Message */}
        <Card>
          <CardHeader>
            <CardTitle>Compose Message</CardTitle>
            <CardDescription>Send a message to school staff</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Recipient Selection */}
            <div className="space-y-2">
              <Label>Recipient *</Label>
              <Select value={recipientType} onValueChange={(v) => setRecipientType(v as RecipientType)}>
                <SelectTrigger className="min-h-[44px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="principal">
                    <div className="flex items-center gap-2">
                      <PersonIcon className="h-4 w-4" />
                      Principal
                    </div>
                  </SelectItem>
                  <SelectItem value="class_teacher">
                    <div className="flex items-center gap-2">
                      <PeopleIcon className="h-4 w-4" />
                      Class Teacher
                    </div>
                  </SelectItem>
                  <SelectItem value="subject_teacher">
                    <div className="flex items-center gap-2">
                      <SchoolIcon className="h-4 w-4" />
                      Subject Teacher
                    </div>
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Subject Teacher Selection */}
            {recipientType === "subject_teacher" && (
              <div className="space-y-2">
                <Label>Select Subject Teacher *</Label>
                <Select value={selectedSubjectTeacherId} onValueChange={setSelectedSubjectTeacherId}>
                  <SelectTrigger className="min-h-[44px]">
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
              </div>
            )}

            {/* Recipient Info */}
            <div className="p-3 bg-muted rounded-lg">
              <p className="text-sm text-muted-foreground">To:</p>
              <p className="font-medium">{getRecipientName()}</p>
              {recipientType === "class_teacher" && studentClassInfo?.className && (
                <p className="text-xs text-muted-foreground">Class: {studentClassInfo.className}</p>
              )}
            </div>

            {/* Subject */}
            <div className="space-y-2">
              <Label>Subject *</Label>
              <Input
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Enter message subject"
                className="min-h-[44px]"
              />
            </div>

            {/* Message Body */}
            <div className="space-y-2">
              <Label>Message *</Label>
              <Textarea
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Type your message here..."
                rows={8}
                className="min-h-[200px]"
              />
            </div>

            {/* Priority */}
            <div className="space-y-2">
              <Label>Priority</Label>
              <Select value={priority} onValueChange={(v) => setPriority(v as Priority)}>
                <SelectTrigger className="min-h-[44px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="low">Low</SelectItem>
                  <SelectItem value="normal">Normal</SelectItem>
                  <SelectItem value="high">High</SelectItem>
                  <SelectItem value="urgent">Urgent</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Send Button */}
            <Button
              onClick={handleSend}
              disabled={isSending || !subject.trim() || !body.trim() || (recipientType === "subject_teacher" && !selectedSubjectTeacherId)}
              className="w-full min-h-[44px]"
              size="lg"
            >
              {isSending ? (
                <>
                  <AccessTimeIcon className="mr-2 h-4 w-4 animate-spin" />
                  Sending...
                </>
              ) : (
                <>
                  <SendIcon className="mr-2 h-4 w-4" />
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
              <div className="text-center py-12 text-muted-foreground">
                <ChatIcon className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <p>No messages yet</p>
                <p className="text-sm mt-2">Start a conversation by sending a message</p>
              </div>
            ) : (
              <div className="space-y-3">
                {mappedThreads.map((thread) => (
                  <Card
                    key={thread.id}
                    className="cursor-pointer hover:bg-accent/50 transition-colors"
                    onClick={() => {
                      setSelectedThread(thread);
                      setViewThreadDialogOpen(true);
                    }}
                  >
                    <CardContent className="p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <p className="font-semibold truncate">{thread.subject}</p>
                            <Badge variant={getPriorityColor(thread.priority)} className="shrink-0">
                              {thread.priority}
                            </Badge>
                          </div>
                          <p className="text-sm text-muted-foreground line-clamp-2">
                            {thread.body}
                          </p>
                          <div className="flex items-center gap-4 mt-2 text-xs text-muted-foreground">
                            <span className="flex items-center gap-1">
                              {thread.sender_id === profile?.id ? (
                                <>
                                  <SendIcon className="h-3 w-3" />
                                  To: {thread.recipient_name}
                                </>
                              ) : (
                                <>
                                  <MailIcon className="h-3 w-3" />
                                  From: {thread.sender_name}
                                </>
                              )}
                            </span>
                            <span>{format(new Date(thread.created_at), "MMM d, yyyy")}</span>
                          </div>
                        </div>
                        <Badge variant="outline" className="shrink-0">
                          {thread.status}
                        </Badge>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* View Thread Dialog */}
      <Dialog open={viewThreadDialogOpen} onOpenChange={setViewThreadDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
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
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <Badge variant={getPriorityColor(selectedThread.priority)}>
                  {selectedThread.priority}
                </Badge>
                <Badge variant="outline">{selectedThread.status}</Badge>
              </div>
              <div className="p-4 bg-muted rounded-lg">
                <p className="whitespace-pre-wrap">{selectedThread.body}</p>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setViewThreadDialogOpen(false)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
