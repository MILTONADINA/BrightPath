/**
 * Teacher Communication Flow
 * Matches specification: Recipient selection, message type, template selection, quota warnings, delivery tracking
 */


import Box from "@mui/material/Box";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import AutoAwesomeIcon from "@mui/icons-material/AutoAwesome";
import ChatBubbleIcon from "@mui/icons-material/ChatBubble";
import ChatIcon from "@mui/icons-material/Chat";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import DescriptionIcon from "@mui/icons-material/Description";
import HistoryIcon from "@mui/icons-material/History";
import MailIcon from "@mui/icons-material/Mail";
import PeopleIcon from "@mui/icons-material/People";
import PersonIcon from "@mui/icons-material/Person";
import SchoolIcon from "@mui/icons-material/School";
import SendIcon from "@mui/icons-material/Send";
import SmartphoneIcon from "@mui/icons-material/Smartphone";
import VisibilityIcon from "@mui/icons-material/Visibility";
import WarningIcon from "@mui/icons-material/Warning";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { PageHeader } from "@/components/shared/PageHeader";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { QuotaWarningBanner } from "@/components/quota/QuotaWarningBanner";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { useTeacherMessagesLogic, MESSAGE_TEMPLATES } from "./hooks/useTeacherMessagesLogic";

export default function TeacherMessages() {
  const {
    profile, channel, setChannel, recipientType, setRecipientType,
    selectedClassId, setSelectedClassId, selectedRecipients, setSelectedRecipients,
    subject, setSubject, body, setBody, selectedTemplate, setSelectedTemplate,
    showSentMessages, setShowSentMessages, isLoading, isSendingMessage,
    teacherCourses, classParents, allParents, recipientCount, quotaBlocked,
    aiLoading, handleAISuggest, handleTemplateSelect, handleSend, allSentMessages,
  } = useTeacherMessagesLogic();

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
        title="Send Messages"
        description="Communicate with parents and guardians"
      />

      {/* Quota Warnings - Show warnings for all channels */}
      {channel === "email" && (
        <QuotaWarningBanner
          featureKey="email_messages"
          label="Email Messages"
          unit=" messages"
        />
      )}
      {channel === "sms" && (
        <QuotaWarningBanner
          featureKey="sms_messages"
          label="SMS Messages"
          unit=" messages"
        />
      )}
      {channel === "whatsapp" && (
        <QuotaWarningBanner
          featureKey="whatsapp_messages"
          label="WhatsApp Messages"
          unit=" messages"
        />
      )}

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

      {/* Sent Messages with Delivery Tracking */}
      <Card>
        <CardHeader>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Box>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <HistoryIcon sx={{ height: 20, width: 20 }} />
                Sent Messages
              </CardTitle>
              <CardDescription>
                Track delivery status of your messages
              </CardDescription>
            </Box>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowSentMessages(!showSentMessages)}
            >
              {showSentMessages ? "Hide" : "Show"} History
            </Button>
          </Box>
        </CardHeader>
        {showSentMessages && (
          <CardContent>
            {messagesLoading || notificationsLoading ? (
              <Box sx={{ textAlign: 'center', py: 4 }}>
                <LoadingSpinner />
              </Box>
            ) : allSentMessages && allSentMessages.length > 0 ? (
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                {allSentMessages.map(
                  (message: {
                    id: string;
                    subject?: string;
                    created_at: string;
                    [key: string]: unknown;
                  }) => {
                    const getStatusBadge = (status: string) => {
                      switch (status) {
                        case "sent":
                        case "delivered":
                          return (
                            <Badge variant="default" className="bg-green-500">
                              <CheckCircleIcon sx={{ height: 12, width: 12, mr: 0.5 }} />
                              Delivered
                            </Badge>
                          );
                        case "pending":
                          return (
                            <Badge variant="secondary">
                              <AccessTimeIcon sx={{ height: 12, width: 12, mr: 0.5 }} />
                              Pending
                            </Badge>
                          );
                        case "failed":
                          return (
                            <Badge variant="destructive">
                              <WarningIcon sx={{ height: 12, width: 12, mr: 0.5 }} />
                              Failed
                            </Badge>
                          );
                        case "read":
                          return (
                            <Badge variant="default" className="bg-blue-500">
                              <VisibilityIcon sx={{ height: 12, width: 12, mr: 0.5 }} />
                              Read
                            </Badge>
                          );
                        default:
                          return <Badge variant="outline">{status}</Badge>;
                      }
                    };

                    const getChannelIcon = (channel: string) => {
                      switch (channel) {
                        case "email":
                          return <MailIcon sx={{ height: 16, width: 16 }} />;
                        case "sms":
                          return <SmartphoneIcon sx={{ height: 16, width: 16 }} />;
                        case "whatsapp":
                          return <ChatBubbleIcon sx={{ height: 16, width: 16 }} />;
                        default:
                          return <ChatIcon sx={{ height: 16, width: 16 }} />;
                      }
                    };

                    return (
                      <Box
                        key={message.id}
                        sx={{ border: 1, borderColor: 'divider', borderRadius: 2, p: 2, display: 'flex', flexDirection: 'column', gap: 1 }}
                      >
                        <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                          <Box sx={{ flex: 1 }}>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5 }}>
                              {getChannelIcon(message.channel)}
                              <Box component="h3" sx={{ fontWeight: 600 }}>
                                {message.subject || "No subject"}
                              </Box>
                              {getStatusBadge(message.status)}
                            </Box>
                            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                              {message.body}
                            </Box>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mt: 1, fontSize: '0.75rem', color: 'text.secondary' }}>
                              <span>
                                Sent:{" "}
                                {format(
                                  new Date(message.created_at),
                                  "MMM d, yyyy h:mm a"
                                )}
                              </span>
                              {message.sent_at && (
                                <span>
                                  Delivered:{" "}
                                  {format(
                                    new Date(message.sent_at),
                                    "MMM d, yyyy h:mm a"
                                  )}
                                </span>
                              )}
                              {message.metadata?.read_at && (
                                <span>
                                  Read:{" "}
                                  {format(
                                    new Date(
                                      message.metadata.read_at as string
                                    ),
                                    "MMM d, yyyy h:mm a"
                                  )}
                                </span>
                              )}
                            </Box>
                          </Box>
                        </Box>
                      </Box>
                    );
                  }
                )}
              </Box>
            ) : (
              <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                <ChatIcon sx={{ height: 48, width: 48, mx: "auto", mb: 2, opacity: 0.5 }} />
                <p>No sent messages yet</p>
              </Box>
            )}
          </CardContent>
        )}
      </Card>
    </Box>
  );
}
