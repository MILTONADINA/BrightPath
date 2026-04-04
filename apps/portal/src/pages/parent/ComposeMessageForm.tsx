/**
 * Compose Message form for Parent Messages page
 */

import AccessTimeIcon from "@mui/icons-material/AccessTime";
import PeopleIcon from "@mui/icons-material/People";
import PersonIcon from "@mui/icons-material/Person";
import SchoolIcon from "@mui/icons-material/School";
import SendIcon from "@mui/icons-material/Send";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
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
import Box from "@mui/material/Box";

type RecipientType = "principal" | "class_teacher" | "subject_teacher";
type Priority = "low" | "normal" | "high" | "urgent";

interface ComposeMessageFormProps {
  recipientType: RecipientType;
  onRecipientTypeChange: (type: RecipientType) => void;
  selectedSubjectTeacherId: string;
  onSubjectTeacherChange: (id: string) => void;
  subject: string;
  onSubjectChange: (value: string) => void;
  body: string;
  onBodyChange: (value: string) => void;
  priority: Priority;
  onPriorityChange: (value: Priority) => void;
  recipientName: string;
  className?: string;
  subjectTeachers: Array<{ id: string; name: string; subject: string }>;
  isSending: boolean;
  onSend: () => void;
}

export function ComposeMessageForm({
  recipientType,
  onRecipientTypeChange,
  selectedSubjectTeacherId,
  onSubjectTeacherChange,
  subject,
  onSubjectChange,
  body,
  onBodyChange,
  priority,
  onPriorityChange,
  recipientName,
  className,
  subjectTeachers,
  isSending,
  onSend,
}: ComposeMessageFormProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Compose Message</CardTitle>
        <CardDescription>Send a message to school staff</CardDescription>
      </CardHeader>
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        {/* Recipient Selection */}
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label>Recipient *</Label>
          <Select value={recipientType} onValueChange={(v) => onRecipientTypeChange(v as RecipientType)}>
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
            <Select value={selectedSubjectTeacherId} onValueChange={onSubjectTeacherChange}>
              <SelectTrigger sx={{ minHeight: '44px' }}>
                <SelectValue placeholder="Select a subject teacher" />
              </SelectTrigger>
              <SelectContent>
                {subjectTeachers.map((teacher) => (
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
          <Box component="p" sx={{ fontWeight: 500 }}>{recipientName}</Box>
          {recipientType === "class_teacher" && className && (
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Class: {className}</Box>
          )}
        </Box>

        {/* Subject */}
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label>Subject *</Label>
          <Input
            value={subject}
            onChange={(e) => onSubjectChange(e.target.value)}
            placeholder="Enter message subject"
            sx={{ minHeight: '44px' }}
          />
        </Box>

        {/* Message Body */}
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label>Message *</Label>
          <Textarea
            value={body}
            onChange={(e) => onBodyChange(e.target.value)}
            placeholder="Type your message here..."
            rows={8}
            sx={{ minHeight: '200px' }}
          />
        </Box>

        {/* Priority */}
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label>Priority</Label>
          <Select value={priority} onValueChange={(v) => onPriorityChange(v as Priority)}>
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
          onClick={onSend}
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
  );
}
