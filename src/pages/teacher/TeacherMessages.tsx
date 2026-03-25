/**
 * Teacher Communication Flow
 * Matches specification: Recipient selection, message type, template selection, quota warnings, delivery tracking
 */

import { useState } from "react";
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
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import VisibilityIcon from "@mui/icons-material/Visibility";
import WarningIcon from "@mui/icons-material/Warning";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Progress } from "@/components/ui/progress";
import { PageHeader } from "@/components/shared/PageHeader";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { useAuth } from "@/contexts/AuthContext";
import { useSMS } from "@/hooks/useSMS";
import { useWhatsApp } from "@/hooks/useWhatsApp";
import { useQuota } from "@/hooks/useQuota";
import { useTeacherCourses } from "@/hooks/useTeacherCourses";
import { useDeliveryTracking } from "@/hooks/useDeliveryTracking";
import { QuotaWarningBanner } from "@/components/quota/QuotaWarningBanner";
import { useAIMessageDraft } from "@/hooks/useAI";
import { fetchClassParents, fetchAllParents } from "@/lib/api/students";
import { fetchSentNotifications } from "@/lib/api/notifications";
import { fetchProfilesByIds } from "@/lib/api/profile";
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
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

type MessageChannel = "email" | "sms" | "whatsapp";
type RecipientType = "all_parents" | "class" | "individual";

interface MessageTemplate {
  id: string;
  name: string;
  subject: string;
  body: string;
  channel: MessageChannel;
}

const MESSAGE_TEMPLATES: MessageTemplate[] = [
  {
    id: "attendance_reminder",
    name: "Attendance Reminder",
    subject: "Attendance Notice",
    body: "Dear Parent/Guardian,\n\nThis is to inform you that your child was absent today. Please contact the school if you have any concerns.\n\nThank you.",
    channel: "sms",
  },
  {
    id: "grade_release",
    name: "Grade Release Notification",
    subject: "New Grades Available",
    body: "Dear Parent/Guardian,\n\nNew grades for your child are now available. Please log in to view the report card.\n\nThank you.",
    channel: "email",
  },
  {
    id: "fee_reminder",
    name: "Fee Reminder",
    subject: "Fee Payment Reminder",
    body: "Dear Parent/Guardian,\n\nThis is a reminder that fee payment is due. Please make payment at your earliest convenience.\n\nThank you.",
    channel: "sms",
  },
  {
    id: "general_announcement",
    name: "General Announcement",
    subject: "School Announcement",
    body: "Dear Parent/Guardian,\n\nThis is a general announcement from the school. Please check your portal for details.\n\nThank you.",
    channel: "whatsapp",
  },
];

export default function TeacherMessages() {
  const { profile, user } = useAuth();
  const queryClient = useQueryClient();
  const { sendSMSAsync, isLoading: smsLoading } = useSMS();
  const { sendWhatsAppAsync, isLoading: whatsappLoading } = useWhatsApp();
  const { checkAndPrompt, smsConfigured, whatsappConfigured } =
    useFeatureConfigurationPrompt();
  const emailQuota = useQuota("email_messages");
  const smsQuota = useQuota("sms_messages");
  const whatsappQuota = useQuota("whatsapp_messages");
  const { suggestMessage, isLoading: aiLoading } = useAIMessageDraft();

  // Use useMessages hook
  const { messages: sentMessagesList, isLoading: messagesLoading, sendMessage, isSending: isSendingMessageHook } = useMessages({ type: 'sent' });

  const [channel, setChannel] = useState<MessageChannel>("email");
  const [recipientType, setRecipientType] =
    useState<RecipientType>("all_parents");
  const [selectedClassId, setSelectedClassId] = useState<string>("");
  const [selectedRecipients, setSelectedRecipients] = useState<string[]>([]);
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [selectedTemplate, setSelectedTemplate] = useState<string>("");
  const [isSending, setIsSending] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [showSentMessages, setShowSentMessages] = useState(false);

  // Get teacher's classes
  const { data: teacherCourses, isLoading: coursesLoading } = useTeacherCourses(
    user?.id || ""
  );

  // Get parents for selected class
  const { data: classParents, isLoading: parentsLoading } = useQuery({
    queryKey: ["class-parents", selectedClassId],
    queryFn: () => fetchClassParents(selectedClassId),
    enabled: !!selectedClassId && recipientType === "class",
  });

  // Get all parents (for "all_parents" option)
  const { data: allParents, isLoading: allParentsLoading } = useQuery({
    queryKey: ["all-parents", profile?.school_id],
    queryFn: () => fetchAllParents(profile?.school_id || ""),
    enabled: recipientType === "all_parents" && !!profile?.school_id,
  });

  // Get notification history (SMS/WhatsApp) - keeping this for legacy/other channels
  const { data: notificationHistory, isLoading: notificationsLoading } = useQuery({
    queryKey: ["sent-notifications", profile?.id],
    queryFn: () => fetchSentNotifications(profile?.id || ""),
    enabled: !!profile?.id
  });

  const isLoading = coursesLoading || parentsLoading || allParentsLoading || messagesLoading || notificationsLoading;
  const isSendingMessage = smsLoading || whatsappLoading || isSending || isSendingMessageHook;

  // Calculate recipient count
  const recipientCount =
    recipientType === "all_parents"
      ? allParents?.length || 0
      : recipientType === "class"
        ? classParents?.length || 0
        : selectedRecipients.length;

  // Check quota warnings
  const quotaStatus =
    channel === "email"
      ? emailQuota.status
      : channel === "sms"
        ? smsQuota.status
        : whatsappQuota.status;
  const quotaWarning =
    quotaStatus &&
    !quotaStatus.unlimited &&
    quotaStatus.percentUsed &&
    quotaStatus.percentUsed >= 80;
  const quotaBlocked =
    quotaStatus && !quotaStatus.unlimited && !quotaStatus.allowed;

  // Handle AI suggestion
  const handleAISuggest = async () => {
    if (!subject.trim()) {
      toast.error("Please enter a subject first");
      return;
    }
    try {
      const result = await suggestMessage({
        context: subject,
        recipientType:
          recipientType === "all_parents" || recipientType === "individual"
            ? "parent"
            : "parent",
        messageType: "announcement",
      });
      if (result?.text) {
        setBody(result.text);
        toast.success("Message suggestion applied");
      }
    } catch {
      // Error handled by hook
    }
  };

  // Apply template
  const handleTemplateSelect = (templateId: string) => {
    const template = MESSAGE_TEMPLATES.find((t) => t.id === templateId);
    if (template) {
      setSubject(template.subject);
      setBody(template.body);
      setChannel(template.channel);
      setSelectedTemplate(templateId);
    }
  };

  // Check quota before sending
  const checkQuotaBeforeSend = async (): Promise<boolean> => {
    // Check quota for all channels including email
    const quota =
      channel === "email"
        ? emailQuota
        : channel === "sms"
          ? smsQuota
          : whatsappQuota;

    if (!quota.status) {
      toast.error("Unable to check quota. Please try again.");
      return false;
    }

    if (quota.status.unlimited) return true;

    if (!quota.status.allowed) {
      toast.error(
        `Quota exceeded. You've reached your ${channel.toUpperCase()} limit.`,
        {
          description: `Limit: ${quota.status.limit} messages. Please upgrade your plan.`,
          action: {
            label: "Upgrade",
            onClick: () => (window.location.href = "/settings/subscription"),
          },
        }
      );
      return false;
    }

    if (
      quota.status.available !== undefined &&
      quota.status.available < recipientCount
    ) {
      toast.error(
        `Insufficient quota. You need ${recipientCount} messages but only have ${quota.status.available} remaining.`,
        {
          action: {
            label: "Upgrade",
            onClick: () => (window.location.href = "/settings/subscription"),
          },
        }
      );
      return false;
    }

    return true;
  };

  const handleSend = async () => {
    if (!subject.trim() || !body.trim()) {
      toast.error("Please fill in subject and message");
      return;
    }

    if (recipientType === "class" && !selectedClassId) {
      toast.error("Please select a class");
      return;
    }

    if (recipientType === "individual" && selectedRecipients.length === 0) {
      toast.error("Please select at least one recipient");
      return;
    }

    if (recipientCount === 0) {
      toast.error("No recipients found");
      return;
    }

    // Check quota
    const canSend = await checkQuotaBeforeSend();
    if (!canSend) return;

    setIsSending(true);

    try {
      // Get recipient IDs and contact info
      let recipients: Array<{ id: string; email?: string; phone?: string }> =
        [];

      type ParentInfo = { id: string; email?: string; phone?: string };
      if (recipientType === "all_parents") {
        recipients =
          (allParents as ParentInfo[] | undefined)?.map((p: ParentInfo) => ({
            id: p.id,
            email: p.email,
            phone: p.phone,
          })) || [];
      } else if (recipientType === "class") {
        recipients =
          (classParents as ParentInfo[] | undefined)?.map((p: ParentInfo) => ({
            id: p.id,
            email: p.email,
            phone: p.phone,
          })) || [];
      } else {
        // Individual - get details for selected IDs
        // Individual - get details for selected IDs
        // Use service layer instead of direct call
        const parentData = await fetchProfilesByIds(selectedRecipients);
        
        recipients =
          parentData?.map((p) => ({
            id: p.id!,
            email: p.email || undefined,
            phone: p.phone || undefined,
          })) || [];
      }

      // Send messages based on channel
      if (channel === "sms") {
        // ... (SMS Logic - unchanged for now)
        const isConfigured = await checkAndPrompt("sms");
        if (!isConfigured && !smsConfigured) return;

        const phoneNumbers = recipients.map(r => r.phone).filter((p): p is string => !!p);
        if (phoneNumbers.length === 0) { toast.error("No phone numbers found"); return; }

        await sendSMSAsync({
          tenant_id: profile?.tenant_id || "",
          to: phoneNumbers,
          message: body,
        });
        toast.success(`SMS sent to ${phoneNumbers.length} recipients`);

      } else if (channel === "whatsapp") {
        // ... (WhatsApp Logic - unchanged)
        const isConfigured = await checkAndPrompt("whatsapp");
        if (!isConfigured && !whatsappConfigured) return;

        const phoneNumbers = recipients.map(r => r.phone).filter((p): p is string => !!p);
        if (phoneNumbers.length === 0) { toast.error("No phone numbers found"); return; }

        // Notification creation logic for whatsapp tracking remains here or should be migrated too?
        // For now leaving as is for external channel tracking
        // ... (existing whatsapp logic)
        const result = await sendWhatsAppAsync({
          tenant_id: profile?.tenant_id || "",
          to: phoneNumbers,
          message: body,
        });
        if (result?.success) toast.success(`WhatsApp sent`);

      } else {
        // Email (converted to Internal Message)
        sendMessage({
          subject,
          body,
          recipients: recipients.map(r => r.id),
          recipient_type: recipientType === 'all_parents' ? 'all' : recipientType === 'class' ? 'class' : 'individual',
          priority: 'normal',
          status: 'sent'
        }, {
          onSuccess: () => {
            toast.success(`Message sent to ${recipients.length} recipients`);
            // Reset form
            setSubject("");
            setBody("");
            setSelectedClassId("");
            setSelectedRecipients([]);
            setSelectedTemplate("");
          }
        });
        // We return early because sendMessage handles onSuccess logic
        setIsSending(false);
        return;
      }

      // Invalidate sent messages query to refresh delivery tracking if using notifications
      queryClient.invalidateQueries({ queryKey: ["sent-notifications"] });

      // Reset form
      setSubject("");
      setBody("");
      setSelectedClassId("");
      setSelectedRecipients([]);
      setSelectedTemplate("");
    } catch (error: unknown) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      toast.error(`Failed to send message: ${errorMessage}`);
    } finally {
      setIsSending(false);
    }
  };

  const allSentMessages = [
    ...(sentMessagesList || []).map((msg) => ({
      id: msg.id,
      subject: msg.subject,
      body: msg.body,
      channel: "email", // Treat internal messages as email/internal
      status: msg.status || "sent",
      created_at: msg.created_at,
      sent_at: msg.sent_at,
      metadata: null,
    })),
    ...(notificationHistory || []),
  ].sort(
    (a, b) =>
      new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );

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
