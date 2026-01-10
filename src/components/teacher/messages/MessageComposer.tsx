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
      <CardContent className="space-y-4">
        {/* Channel Selection */}
        <div className="space-y-2">
          <Label>Message Channel</Label>
          <Select
            value={channel}
            onValueChange={(v) => setChannel(v as MessageChannel)}
          >
            <SelectTrigger className="min-h-[44px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="email">
                <div className="flex items-center gap-2">
                  <MailIcon className="h-4 w-4" />
                  Email
                </div>
              </SelectItem>
              <SelectItem value="sms">
                <div className="flex items-center gap-2">
                  <SmartphoneIcon className="h-4 w-4" />
                  SMS
                </div>
              </SelectItem>
              <SelectItem value="whatsapp">
                <div className="flex items-center gap-2">
                  <ChatBubbleIcon className="h-4 w-4" />
                  WhatsApp
                </div>
              </SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Recipient Type */}
        <div className="space-y-2">
          <Label>Recipients</Label>
          <Select
            value={recipientType}
            onValueChange={(v) => setRecipientType(v as RecipientType)}
          >
            <SelectTrigger className="min-h-[44px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all_parents">
                <div className="flex items-center gap-2">
                  <PeopleIcon className="h-4 w-4" />
                  All Parents
                </div>
              </SelectItem>
              <SelectItem value="class">
                <div className="flex items-center gap-2">
                  <SchoolIcon className="h-4 w-4" />
                  Specific Class
                </div>
              </SelectItem>
              <SelectItem value="individual">
                <div className="flex items-center gap-2">
                  <PersonIcon className="h-4 w-4" />
                  Individual
                </div>
              </SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Class Selector */}
        {recipientType === "class" && (
          <div className="space-y-2">
            <Label>Select Class</Label>
            <Select
              value={selectedClassId}
              onValueChange={setSelectedClassId}
            >
              <SelectTrigger className="min-h-[44px]">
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
              <p className="text-sm text-muted-foreground">
                {classParents.length} parent(s) will receive this message
              </p>
            )}
          </div>
        )}

        {/* Individual Recipients */}
        {recipientType === "individual" && (
          <div className="space-y-2">
            <Label>Select Recipients</Label>
            <div className="border rounded-md p-3 max-h-48 overflow-y-auto space-y-2">
              {(allParents || []).map((parent) => (
                  <div
                    key={parent.id}
                    className="flex items-center space-x-2"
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
                    <Label className="font-normal cursor-pointer">
                      {parent.full_name}{" "}
                      {parent.email && `(${parent.email})`}
                    </Label>
                  </div>
                )
              )}
            </div>
          </div>
        )}

        {/* Template Selection */}
        <div className="space-y-2">
          <Label>Message Template (Optional)</Label>
          <Select
            value={selectedTemplate}
            onValueChange={handleTemplateSelect}
          >
            <SelectTrigger className="min-h-[44px]">
              <SelectValue placeholder="Select a template" />
            </SelectTrigger>
            <SelectContent>
              {MESSAGE_TEMPLATES.filter(
                (t) => t.channel === channel || channel === "email"
              ).map((template) => (
                <SelectItem key={template.id} value={template.id}>
                  <div className="flex items-center gap-2">
                    <DescriptionIcon className="h-4 w-4" />
                    {template.name}
                  </div>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Subject */}
        <div className="space-y-2">
          <Label>Subject</Label>
          <Input
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Enter message subject"
            className="min-h-[44px]"
          />
        </div>

        {/* Message Body */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label>Message</Label>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleAISuggest}
              disabled={aiLoading || !subject.trim()}
              className="text-xs"
            >
              <AutoAwesomeIcon className="mr-1 h-3 w-3" />
              {aiLoading ? "Generating..." : "AI Suggest"}
            </Button>
          </div>
          <Textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Type your message here..."
            rows={8}
            className="min-h-[200px]"
          />
          {channel === "sms" && (
            <p className="text-sm text-muted-foreground">
              Character count: {body.length} / 160 (SMS limit)
            </p>
          )}
        </div>

        {/* Recipient Count */}
        <div className="flex items-center justify-between p-3 bg-muted rounded-md">
          <span className="text-sm font-medium">Recipients:</span>
          <Badge variant="secondary">{recipientCount}</Badge>
        </div>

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
          className="w-full min-h-[44px]"
          size="lg"
        >
          {isSendingMessage ? (
            <>
              <AccessTimeIcon className="mr-2 h-4 w-4 animate-spin" />
              Sending...
            </>
          ) : (
            <>
              <SendIcon className="mr-2 h-4 w-4" />
              Send to {recipientCount}{" "}
              {recipientCount === 1 ? "recipient" : "recipients"}
            </>
          )}
        </Button>
      </CardContent>
    </Card>
  );
}
