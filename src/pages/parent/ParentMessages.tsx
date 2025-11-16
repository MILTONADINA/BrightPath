/**
 * Parent Send Message Flow
 * Matches specification: Recipient selector (Principal/Class Teacher/Subject Teachers),
 * subject line, message body, priority, send and view thread
 */

import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/shared/PageHeader";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { useAuth } from "@/contexts/AuthContext";
import { useChildrenForParent } from "@/hooks/useStudents";
import { supabase } from "@/integrations/supabase/client";
import {
  MessageSquare,
  Send,
  User,
  Users,
  GraduationCap,
  AlertCircle,
  CheckCircle,
  Clock,
  Mail,
} from "lucide-react";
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
  const [isSending, setIsSending] = useState(false);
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
        .from("enrollments")
        .select(`
          class_section_id,
          class_sections(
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

      // Get subject teachers for this class
      const { data: timetable } = await supabase
        .from("timetable_slots")
        .select(`
          teacher_id,
          courses(
            name,
            code
          ),
          profiles:teacher_id(
            id,
            full_name,
            email
          )
        `)
        .eq("class_section_id", enrollment.class_section_id);

      type TimetableSlot = {
        teacher_id?: string | null;
        profiles?: { full_name?: string; email?: string } | null;
        courses?: { name?: string } | null;
      };
      type TeacherInfo = {
        id: string;
        name: string;
        email: string;
        subject: string;
      };
      const subjectTeachers: TeacherInfo[] = (timetable as TimetableSlot[] | null)
        ?.filter((slot: TimetableSlot) => slot.teacher_id && slot.profiles)
        .map((slot: TimetableSlot) => ({
          id: slot.teacher_id!,
          name: slot.profiles!.full_name || "Unknown",
          email: slot.profiles!.email || "",
          subject: slot.courses?.name || "Unknown",
        })) || [];

      // Get unique subject teachers
      const uniqueTeachers = Array.from(
        new Map(subjectTeachers.map((t: TeacherInfo) => [t.id, t])).values()
      );

      return {
        classTeacher: enrollment.class_sections?.profiles
          ? {
              id: enrollment.class_sections.profiles.id,
              name: enrollment.class_sections.profiles.full_name,
              email: enrollment.class_sections.profiles.email,
            }
          : null,
        subjectTeachers: uniqueTeachers,
        className: enrollment.class_sections?.name || "Unknown",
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

  // Get message threads
  const { data: messageThreads, isLoading: threadsLoading } = useQuery({
    queryKey: ["parent-message-threads", profile?.id, selectedChildId],
    queryFn: async () => {
      if (!profile?.id) return [];

      const { data, error } = await supabase
        .from("notifications")
        .select(`
          id,
          subject,
          body,
          priority,
          created_at,
          sender_id,
          recipient_id,
          status,
          thread_id,
          sender:profiles!sender_id(
            full_name
          ),
          recipient:profiles!recipient_id(
            full_name
          )
        `)
        .or(`sender_id.eq.${profile.id},recipient_id.eq.${profile.id}`)
        .order("created_at", { ascending: false })
        .limit(50);

      if (error) throw error;

      type MessageRow = {
        id: string;
        subject?: string | null;
        body?: string | null;
        [key: string]: unknown;
      };
      return (data || []).map((msg: MessageRow) => ({
        id: msg.id,
        subject: msg.subject || "No Subject",
        body: msg.body,
        priority: msg.priority || "normal",
        created_at: msg.created_at,
        sender_id: msg.sender_id,
        recipient_id: msg.recipient_id,
        sender_name: msg.sender?.full_name || "Unknown",
        recipient_name: msg.recipient?.full_name || "Unknown",
        status: msg.status,
        thread_id: msg.thread_id,
      })) as MessageThread[];
    },
    enabled: !!profile?.id,
  });

  const sendMessageMutation = useMutation({
    mutationFn: async () => {
      if (!subject.trim() || !body.trim()) {
        throw new Error("Please fill in subject and message");
      }

      if (!profile?.id || !profile?.tenant_id) {
        throw new Error("User profile not found");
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
        throw new Error(`Recipient not found. Please select a valid ${recipientType.replace("_", " ")}.`);
      }

      // Create notification/message
      const { error } = await supabase
        .from("notifications")
        .insert({
          recipient_id: recipientId,
          sender_id: profile.id,
          subject,
          body,
          priority,
          channel: "email",
          status: "pending",
          tenant_id: profile.tenant_id,
        });

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["parent-message-threads"] });
      toast.success("Message sent successfully");
      setSubject("");
      setBody("");
      setPriority("normal");
      setSelectedSubjectTeacherId("");
    },
    onError: (error: Error) => {
      toast.error(`Failed to send message: ${error.message}`);
    },
  });

  const handleSend = async () => {
    setIsSending(true);
    try {
      await sendMessageMutation.mutateAsync();
    } finally {
      setIsSending(false);
    }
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
                      <User className="h-4 w-4" />
                      Principal
                    </div>
                  </SelectItem>
                  <SelectItem value="class_teacher">
                    <div className="flex items-center gap-2">
                      <Users className="h-4 w-4" />
                      Class Teacher
                    </div>
                  </SelectItem>
                  <SelectItem value="subject_teacher">
                    <div className="flex items-center gap-2">
                      <GraduationCap className="h-4 w-4" />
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
                  <Clock className="mr-2 h-4 w-4 animate-spin" />
                  Sending...
                </>
              ) : (
                <>
                  <Send className="mr-2 h-4 w-4" />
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
            {!messageThreads || messageThreads.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                <MessageSquare className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <p>No messages yet</p>
                <p className="text-sm mt-2">Start a conversation by sending a message</p>
              </div>
            ) : (
              <div className="space-y-3">
                {messageThreads.map((thread) => (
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
                                  <Send className="h-3 w-3" />
                                  To: {thread.recipient_name}
                                </>
                              ) : (
                                <>
                                  <Mail className="h-3 w-3" />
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
                  {format(new Date(selectedThread.created_at), "MMM d, yyyy 'at' h:mm a")}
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
