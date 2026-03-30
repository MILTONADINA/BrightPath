import Box from "@mui/material/Box";
import AutoAwesomeIcon from "@mui/icons-material/AutoAwesome";
import ChatBubbleIcon from "@mui/icons-material/ChatBubble";
import MailIcon from "@mui/icons-material/Mail";
import PeopleIcon from "@mui/icons-material/People";
import PersonIcon from "@mui/icons-material/Person";
import SchoolIcon from "@mui/icons-material/School";
import SendIcon from "@mui/icons-material/Send";
import SmartphoneIcon from "@mui/icons-material/Smartphone";
import WarningIcon from "@mui/icons-material/Warning";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { MESSAGE_TEMPLATES } from "./hooks/useTeacherMessagesLogic";

interface Props { channel: string; setChannel: (v: string) => void; recipientType: string; setRecipientType: (v: string) => void; selectedClassId: string; setSelectedClassId: (v: string) => void; selectedRecipients: string[]; setSelectedRecipients: (v: string[]) => void; subject: string; setSubject: (v: string) => void; body: string; setBody: (v: string) => void; selectedTemplate: string; isSendingMessage: boolean; teacherCourses: any; classParents: any; allParents: any; recipientCount: number; quotaBlocked: boolean; aiLoading: boolean; handleAISuggest: () => void; handleTemplateSelect: (id: string) => void; handleSend: () => void; [key: string]: any; }

export function TeacherMessageComposer(props: Props) {
  const { channel, setChannel, recipientType, setRecipientType, selectedClassId, setSelectedClassId, selectedRecipients, setSelectedRecipients, subject, setSubject, body, setBody, selectedTemplate, isSendingMessage, teacherCourses, classParents, allParents, recipientCount, quotaBlocked, aiLoading, handleAISuggest, handleTemplateSelect, handleSend } = props;
  return (
      <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { xs: '1fr', md: 'repeat(3, 1fr)' } }}>
        {/* Message Composer */}
        <Box sx={{ gridColumn: { md: 'span 2' }, display: 'flex', flexDirection: 'column', gap: 3 }}>
          <Card>
            <CardHeader>
              <CardTitle>Compose Message</CardTitle>
              <CardDescription>
                Select recipients and compose your message
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Channel Selection */}
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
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
                  <SelectTrigger className="min-h-[44px]">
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
                  <Box sx={{ border: 1, borderColor: 'divider', borderRadius: 1, p: 1.5, maxHeight: 192, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 1 }}>
                    {(allParents || []).map(
                      (parent: { id: string;[key: string]: unknown }) => (
                        <Box
                          key={parent.id}
                          sx={{ display: 'flex', alignItems: 'center', gap: 1 }}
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
                  <SelectTrigger className="min-h-[44px]">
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
                  className="min-h-[44px]"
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
                    className="text-xs"
                  >
                    <AutoAwesomeIcon sx={{ height: 12, width: 12, mr: 0.5 }} />
                    {aiLoading ? "Generating..." : "AI Suggest"}
                  </Button>
                </Box>
                <Textarea
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  placeholder="Type your message here..."
                  rows={8}
                  className="min-h-[200px]"
                />
                {channel === "sms" && (
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                    Character count: {body.length} / 160 (SMS limit)
                  </Box>
                )}
              </Box>

              {/* Recipient Count */}
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 1.5, bgcolor: 'action.hover', borderRadius: 1 }}>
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
                className="min-h-[44px]" sx={{ width: '100%' }}
                size="lg"
              >
                {isSendingMessage ? (
                  <>
                    <AccessTimeIcon sx={{ height: 16, width: 16, mr: 1.0 }} />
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
        </Box>

        {/* Templates & Info Sidebar */}
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          <Card>
            <CardHeader>
              <CardTitle>Quick Templates</CardTitle>
              <CardDescription>Pre-written message templates</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {MESSAGE_TEMPLATES.filter(
                (t) => t.channel === channel || channel === "email"
              ).map((template) => (
                <Button
                  key={template.id}
                  variant="outline"
                  sx={{ width: '100%', justifyContent: 'flex-start' }}
                  onClick={() => handleTemplateSelect(template.id)}
                >
                  <DescriptionIcon sx={{ mr: 1, height: 16, width: 16 }} />
                  {template.name}
                </Button>
              ))}
            </CardContent>
          </Card>

          {/* Quota Status */}
          {(channel === "sms" ||
            channel === "whatsapp" ||
            channel === "email") &&
            quotaStatus && (
              <Card>
                <CardHeader>
                  <CardTitle>Quota Status</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  {quotaStatus.unlimited ? (
                    <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Unlimited</Box>
                  ) : (
                    <>
                      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.875rem' }}>
                        <span>Used</span>
                        <Box component="span" sx={{ fontWeight: 500 }}>
                          {quotaStatus.current} / {quotaStatus.limit}
                        </Box>
                      </Box>
                      <Progress value={quotaStatus.percentUsed || 0} />
                      {quotaStatus.available !== undefined && (
                        <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                          {quotaStatus.available} remaining
                        </Box>
                      )}
                    </>
                  )}
                </CardContent>
              </Card>
            )}
        </Box>
      </Box>
  );
}
