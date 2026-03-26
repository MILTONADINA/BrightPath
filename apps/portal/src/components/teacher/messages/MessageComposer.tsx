import AccessTimeIcon from "@mui/icons-material/AccessTime";
import AutoAwesomeIcon from "@mui/icons-material/AutoAwesome";
import ChatBubbleIcon from "@mui/icons-material/ChatBubble";
import MailIcon from "@mui/icons-material/Mail";
import PeopleIcon from "@mui/icons-material/People";
import PersonIcon from "@mui/icons-material/Person";
import SchoolIcon from "@mui/icons-material/School";
import SendIcon from "@mui/icons-material/Send";
import SmartphoneIcon from "@mui/icons-material/Smartphone";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
// Import from types instead of redeclaring
import { MessageChannel, RecipientType, MESSAGE_TEMPLATES } from "./types";
import DescriptionIcon from "@mui/icons-material/Description";

import { ParentProfile } from "@/lib/api/teacher";
import { Box } from "@mui/material";

interface MessageComposerProps {
  channel: MessageChannel;
  setChannel: (v: MessageChannel) => void;
  recipientType: RecipientType;
  setRecipientType: (v: RecipientType) => void;
  selectedClassId: string;
  setSelectedClassId: (v: string) => void;
  selectedRecipients: string[];
  setSelectedRecipients: (v: string[]) => void;
  subject: string;
  setSubject: (v: string) => void;
  body: string;
  setBody: (v: string) => void;
  selectedTemplate: string;
  handleTemplateSelect: (v: string) => void;
  teacherCourses: Array<{ class_id: string; class_name: string; subject_name: string }>;
  classParents: ParentProfile[];
  allParents: ParentProfile[];
  handleSend: () => void;
  isSendingMessage: boolean;
  quotaBlocked: boolean | undefined;
  recipientCount: number;
  handleAISuggest: () => void;
  aiLoading: boolean;
}

export function MessageComposer({
  channel, setChannel,
  recipientType, setRecipientType,
  selectedClassId, setSelectedClassId,
  selectedRecipients, setSelectedRecipients,
  subject, setSubject,
  body, setBody,
  selectedTemplate, handleTemplateSelect,
  teacherCourses, classParents, allParents,
  handleSend, isSendingMessage, quotaBlocked, recipientCount,
  handleAISuggest, aiLoading
}: MessageComposerProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Compose Message</CardTitle>
        <CardDescription>
          Select recipients and compose your message
        </CardDescription>
      </CardHeader>
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        {/* Channel Selection */}
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label>Message Channel</Label>
          <Select
            value={channel}
            onValueChange={(v) => setChannel(v as MessageChannel)}
          >
            <SelectTrigger sx={{ minHeight: '44px' }}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="email">
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <MailIcon sx={{ height: 16, width: 16 }} />
                  Email
                </Box>
              </SelectItem>
              <SelectItem value="sms">
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <SmartphoneIcon sx={{ height: 16, width: 16 }} />
                  SMS
                </Box>
              </SelectItem>
              <SelectItem value="whatsapp">
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <ChatBubbleIcon sx={{ height: 16, width: 16 }} />
                  WhatsApp
                </Box>
              </SelectItem>
            </SelectContent>
          </Select>
        </Box>

        {/* Recipient Type */}
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label>Recipients</Label>
          <Select
            value={recipientType}
            onValueChange={(v) => setRecipientType(v as RecipientType)}
          >
            <SelectTrigger sx={{ minHeight: '44px' }}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all_parents">
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <PeopleIcon sx={{ height: 16, width: 16 }} />
                  All Parents
                </Box>
              </SelectItem>
              <SelectItem value="class">
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <SchoolIcon sx={{ height: 16, width: 16 }} />
                  Specific Class
                </Box>
              </SelectItem>
              <SelectItem value="individual">
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <PersonIcon sx={{ height: 16, width: 16 }} />
                  Individual
                </Box>
              </SelectItem>
            </SelectContent>
          </Select>
        </Box>

        {/* Class Selector */}
        {recipientType === "class" && (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label>Select Class</Label>
            <Select
              value={selectedClassId}
              onValueChange={setSelectedClassId}
            >
              <SelectTrigger sx={{ minHeight: '44px' }}>
                <SelectValue placeholder="Select a class" />
              </SelectTrigger>
              <SelectContent>
                {teacherCourses?.map(
                  (course: {
                    class_id: string;
                    class_name: string;
                    subject_name: string;
                  }) => (
                    <SelectItem
                      key={course.class_id}
                      value={course.class_id}
                    >
                      {course.class_name} - {course.subject_name}
                    </SelectItem>
                  )
                )}
              </SelectContent>
            </Select>
            {classParents && (
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                {classParents.length} parent(s) will receive this message
              </Box>
            )}
          </Box>
        )}

        {/* Individual Recipients */}
        {recipientType === "individual" && (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label>Select Recipients</Label>
            <Box sx={{ maxHeight: '12rem', border: 1, borderColor: 'divider', borderRadius: 1, p: 1.5, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 1 }}>
              {(allParents || []).map((parent) => (
                  <Box
                    key={parent.id}
                    sx={{ display: 'flex', alignItems: 'center', flexDirection: 'row', gap: 1 }}
                  >
                    <Checkbox
                      checked={selectedRecipients.includes(parent.id)}
                      onCheckedChange={(checked) => {
                        if (checked) {
                          setSelectedRecipients([
                            ...selectedRecipients,
                            parent.id,
                          ]);
                        } else {
                          setSelectedRecipients(
                            selectedRecipients.filter(
                              (id) => id !== parent.id
                            )
                          );
                        }
                      }}
                    />
                    <Label sx={{ fontWeight: 400, cursor: 'pointer' }}>
                      {parent.full_name}{" "}
                      {parent.email && `(${parent.email})`}
                    </Label>
                  </Box>
                )
              )}
            </Box>
          </Box>
        )}

        {/* Template Selection */}
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label>Message Template (Optional)</Label>
          <Select
            value={selectedTemplate}
            onValueChange={handleTemplateSelect}
          >
            <SelectTrigger sx={{ minHeight: '44px' }}>
              <SelectValue placeholder="Select a template" />
            </SelectTrigger>
            <SelectContent>
              {MESSAGE_TEMPLATES.filter(
                (t) => t.channel === channel || channel === "email"
              ).map((template) => (
                <SelectItem key={template.id} value={template.id}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <DescriptionIcon sx={{ height: 16, width: 16 }} />
                    {template.name}
                  </Box>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Box>

        {/* Subject */}
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label>Subject</Label>
          <Input
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Enter message subject"
            sx={{ minHeight: '44px' }}
          />
        </Box>

        {/* Message Body */}
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Label>Message</Label>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleAISuggest}
              disabled={aiLoading || !subject.trim()}
              sx={{ fontSize: '0.75rem' }}
            >
              <AutoAwesomeIcon sx={{ mr: 0.5, height: 12, width: 12 }} />
              {aiLoading ? "Generating..." : "AI Suggest"}
            </Button>
          </Box>
          <Textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Type your message here..."
            rows={8}
            sx={{ minHeight: '200px' }}
          />
          {channel === "sms" && (
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
              Character count: {body.length} / 160 (SMS limit)
            </Box>
          )}
        </Box>

        {/* Recipient Count */}
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 1.5, bgcolor: 'grey.100', borderRadius: 1 }}>
          <Box component="span" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Recipients:</Box>
          <Badge variant="secondary">{recipientCount}</Badge>
        </Box>

        {/* Send Button */}
        <Button
          onClick={handleSend}
          disabled={
            isSendingMessage ||
            quotaBlocked ||
            !subject.trim() ||
            !body.trim() ||
            recipientCount === 0
          }
          sx={{ width: '100%', minHeight: '44px' }}
          size="lg"
        >
          {isSendingMessage ? (
            <>
              <AccessTimeIcon sx={{ mr: 1, height: 16, width: 16, animation: 'spin 1s linear infinite' }} />
              Sending...
            </>
          ) : (
            <>
              <SendIcon sx={{ mr: 1, height: 16, width: 16 }} />
              Send to {recipientCount}{" "}
              {recipientCount === 1 ? "recipient" : "recipients"}
            </>
          )}
        </Button>
      </CardContent>
    </Card>
  );
}
