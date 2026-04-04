/**
 * Parent Send Message Flow
 * Matches specification: Recipient selector (Principal/Class Teacher/Subject Teachers),
 * subject line, message body, priority, send and view thread
 */

import { useState, useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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
import { toast } from "sonner";
import Box from "@mui/material/Box";
import { ComposeMessageForm } from "./ComposeMessageForm";
import { MessageThreadsList, ViewThreadDialog, type MessageThread } from "./MessageThreadsList";

type RecipientType = "principal" | "class_teacher" | "subject_teacher";
type Priority = "low" | "normal" | "high" | "urgent";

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
  const _queryClient = useQueryClient();
  const { data: children, isLoading: childrenLoading } = useChildrenForParent(profile?.id || "");
  const [selectedChildId, setSelectedChildId] = useState<string | undefined>(undefined);
  const [recipientType, setRecipientType] = useState<RecipientType>("principal");
  const [selectedSubjectTeacherId, setSelectedSubjectTeacherId] = useState<string>("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [priority, setPriority] = useState<Priority>("normal");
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
  const mappedThreads: MessageThread[] = (messageThreads as MessageRecord[] | undefined)?.map(msg => ({
    id: msg.id,
    subject: msg.subject || "",
    body: msg.body || "",
    priority: msg.priority || "normal",
    created_at: msg.created_at || "",
    sender_id: msg.sender_id || "",
    recipient_id: msg.message_recipients?.[0]?.recipient_id || "",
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
      recipients: [recipientId],
      recipient_type: 'individual',
      priority,
      status: 'sent'
    }, {
      onSuccess: () => {
        setSubject("");
        setBody("");
        setPriority("normal");
        setSelectedSubjectTeacherId("");
      }
    });
  };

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

  const isLoading = childrenLoading || classInfoLoading || principalLoading || threadsLoading;

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh' }}>
        <LoadingSpinner />
      </Box>
    );
  }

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

      <Box sx={{ gridTemplateColumns: { md: 'repeat(2, 1fr)' }, display: 'grid', gap: 3 }}>
        <ComposeMessageForm
          recipientType={recipientType}
          onRecipientTypeChange={setRecipientType}
          selectedSubjectTeacherId={selectedSubjectTeacherId}
          onSubjectTeacherChange={setSelectedSubjectTeacherId}
          subject={subject}
          onSubjectChange={setSubject}
          body={body}
          onBodyChange={setBody}
          priority={priority}
          onPriorityChange={setPriority}
          recipientName={getRecipientName()}
          className={studentClassInfo?.className}
          subjectTeachers={studentClassInfo?.subjectTeachers || []}
          isSending={isSending}
          onSend={handleSend}
        />

        <MessageThreadsList
          threads={mappedThreads}
          profileId={profile?.id}
          onSelectThread={(thread) => {
            setSelectedThread(thread);
            setViewThreadDialogOpen(true);
          }}
        />
      </Box>

      <ViewThreadDialog
        open={viewThreadDialogOpen}
        onOpenChange={setViewThreadDialogOpen}
        thread={selectedThread}
        profileId={profile?.id}
      />
    </Box>
  );
}
