/**
 * Teacher Communication Flow
 * Matches specification: Recipient selection, message type, template selection, quota warnings, delivery tracking
 */

import { useState } from "react";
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
import { supabase } from "@/integrations/supabase/client";
import { useAIMessageDraft } from "@/hooks/useAI";
import {
  MessageSquare,
  Send,
  Mail,
  Smartphone,
  MessageCircle,
  Users,
  GraduationCap,
  User,
  FileText,
  AlertTriangle,
  CheckCircle,
  Clock,
  TrendingUp,
  Eye,
  History,
  Sparkles,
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
    queryFn: async () => {
      if (!selectedClassId || !profile?.school_id) return [];

      // Get students in the class
      const { data: enrollments } = await supabase
        .from("enrollments")
        .select(
          `
          student_id,
          students!inner(
            id,
            profiles:profile_id(
              id,
              full_name,
              email,
              phone
            ),
            households(
              parent_profiles:parent_profile_id(
                id,
                full_name,
                email,
                phone
              )
            )
          )
        `
        )
        .eq("class_section_id", selectedClassId)
        .eq("status", "active");

      if (!enrollments) return [];

      // Extract unique parents
      type ParentProfile = { id: string; [key: string]: unknown };
      type Household = { parent_profiles?: ParentProfile | null };
      type EnrollmentWithStudent = {
        students?: { households?: Household[] | null } | null;
      };
      const parentMap = new Map<string, ParentProfile>();
      (enrollments as EnrollmentWithStudent[]).forEach(
        (enrollment: EnrollmentWithStudent) => {
          if (enrollment.students?.households) {
            enrollment.students.households.forEach((household: Household) => {
              if (household.parent_profiles) {
                const parent = household.parent_profiles;
                if (!parentMap.has(parent.id)) {
                  parentMap.set(parent.id, parent);
                }
              }
            });
          }
        }
      );

      return Array.from(parentMap.values());
    },
    enabled: !!selectedClassId && recipientType === "class",
  });

  // Get sent messages for delivery tracking
  const { data: sentMessages, isLoading: sentMessagesLoading } = useQuery({
    queryKey: ["sent-messages", profile?.id],
    queryFn: async () => {
      if (!profile?.id) return [];

      const { data } = await supabase
        .from("notifications")
        .select(
          `
          id,
          subject,
          body,
          channel,
          status,
          created_at,
          sent_at,
          metadata,
          recipients:recipient_id(
            id,
            full_name,
            email
          )
        `
        )
        .eq("sender_id", profile.id)
        .order("created_at", { ascending: false })
        .limit(20);

      return data || [];
    },
    enabled: !!profile?.id,
  });

  // Get all parents (for "all_parents" option)
  const { data: allParents, isLoading: allParentsLoading } = useQuery({
    queryKey: ["all-parents", profile?.school_id],
    queryFn: async () => {
      if (!profile?.school_id) return [];

      const { data } = await supabase
        .from("households")
        .select(
          `
          parent_profiles:parent_profile_id(
            id,
            full_name,
            email,
            phone
          )
        `
        )
        .eq("school_id", profile.school_id);

      if (!data) return [];

      type ParentProfile = { id: string; [key: string]: unknown };
      type ItemWithParent = { parent_profiles?: ParentProfile | null };
      const parentMap = new Map<string, ParentProfile>();
      (data as ItemWithParent[]).forEach((item: ItemWithParent) => {
        if (item.parent_profiles && !parentMap.has(item.parent_profiles.id)) {
          parentMap.set(item.parent_profiles.id, item.parent_profiles);
        }
      });

      return Array.from(parentMap.values());
    },
    enabled: recipientType === "all_parents" && !!profile?.school_id,
  });

  const isLoading = coursesLoading || parentsLoading || allParentsLoading;
  const isSendingMessage = smsLoading || whatsappLoading || isSending;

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
        const { data: parentData } = await supabase
          .from("profiles")
          .select("id, email, phone")
          .in("id", selectedRecipients);

        recipients =
          parentData?.map((p) => ({
            id: p.id,
            email: p.email,
            phone: p.phone,
          })) || [];
      }

      // Send messages based on channel
      if (channel === "sms") {
        // Check SMS configuration
        const isConfigured = await checkAndPrompt("sms");
        if (!isConfigured && !smsConfigured) {
          return; // User was prompted to set up, don't proceed
        }

        const phoneNumbers = recipients
          .map((r) => r.phone)
          .filter((phone): phone is string => !!phone);

        if (phoneNumbers.length === 0) {
          toast.error("No phone numbers found for recipients");
          return;
        }

        await sendSMSAsync({
          tenant_id: profile?.tenant_id || "",
          to: phoneNumbers,
          message: body,
        });

        toast.success(`SMS sent to ${phoneNumbers.length} recipients`);
      } else if (channel === "whatsapp") {
        // Check WhatsApp configuration
        const isConfigured = await checkAndPrompt("whatsapp");
        if (!isConfigured && !whatsappConfigured) {
          return; // User was prompted to set up, don't proceed
        }
        const phoneNumbers = recipients
          .map((r) => r.phone)
          .filter((phone): phone is string => !!phone);

        if (phoneNumbers.length === 0) {
          toast.error("No phone numbers found for recipients");
          return;
        }

        // Create notification records first
        const notifications = recipients.map((recipient) => ({
          recipient_id: recipient.id,
          sender_id: profile?.id,
          subject,
          body,
          channel: "whatsapp",
          status: "pending",
          tenant_id: profile?.tenant_id,
        }));

        const { data: insertedNotifications, error: notificationError } =
          await supabase
            .from("notifications")
            .insert(notifications)
            .select("id");

        if (notificationError) throw notificationError;

        // Send WhatsApp messages
        try {
          const result = await sendWhatsAppAsync({
            tenant_id: profile?.tenant_id || "",
            to: phoneNumbers,
            message: body,
            notification_id: insertedNotifications?.[0]?.id,
          });

          if (result?.success) {
            // Update notification statuses
            if (insertedNotifications && insertedNotifications.length > 0) {
              await supabase
                .from("notifications")
                .update({
                  status: "sent",
                  sent_at: new Date().toISOString(),
                })
                .in(
                  "id",
                  insertedNotifications.map((n) => n.id)
                );
            }

            toast.success(
              `WhatsApp message sent to ${phoneNumbers.length} recipients`
            );
          }
        } catch (whatsappError: unknown) {
          // Update notifications to failed status
          if (insertedNotifications && insertedNotifications.length > 0) {
            await supabase
              .from("notifications")
              .update({
                status: "failed",
                metadata: { error: whatsappError.message },
              })
              .in(
                "id",
                insertedNotifications.map((n) => n.id)
              );
          }
          throw whatsappError;
        }
      } else {
        // Email - create notifications
        const notifications = recipients.map((recipient) => ({
          recipient_id: recipient.id,
          sender_id: profile?.id,
          subject,
          body,
          channel: "email",
          status: "pending",
          tenant_id: profile?.tenant_id,
        }));

        const { error } = await supabase
          .from("notifications")
          .insert(notifications);

        if (error) throw error;

        toast.success(`Email sent to ${recipients.length} recipients`);
      }

      // Invalidate sent messages query to refresh delivery tracking
      queryClient.invalidateQueries({ queryKey: ["sent-messages"] });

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

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <LoadingSpinner />
      </div>
    );
  }

  return (
    <div className="space-y-6">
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

      <div className="grid gap-6 md:grid-cols-3">
        {/* Message Composer */}
        <div className="md:col-span-2 space-y-6">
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
                        <Mail className="h-4 w-4" />
                        Email
                      </div>
                    </SelectItem>
                    <SelectItem value="sms">
                      <div className="flex items-center gap-2">
                        <Smartphone className="h-4 w-4" />
                        SMS
                      </div>
                    </SelectItem>
                    <SelectItem value="whatsapp">
                      <div className="flex items-center gap-2">
                        <MessageCircle className="h-4 w-4" />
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
                        <Users className="h-4 w-4" />
                        All Parents
                      </div>
                    </SelectItem>
                    <SelectItem value="class">
                      <div className="flex items-center gap-2">
                        <GraduationCap className="h-4 w-4" />
                        Specific Class
                      </div>
                    </SelectItem>
                    <SelectItem value="individual">
                      <div className="flex items-center gap-2">
                        <User className="h-4 w-4" />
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
                          class_section_id: string;
                          class_sections?: { name?: string } | null;
                          courses?: { name?: string } | null;
                        }) => (
                          <SelectItem
                            key={course.class_section_id}
                            value={course.class_section_id}
                          >
                            {course.class_sections?.name} -{" "}
                            {course.courses?.name}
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
                    {(allParents || []).map(
                      (parent: { id: string; [key: string]: unknown }) => (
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
                          <FileText className="h-4 w-4" />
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
                    <Sparkles className="mr-1 h-3 w-3" />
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
                    <Clock className="mr-2 h-4 w-4 animate-spin" />
                    Sending...
                  </>
                ) : (
                  <>
                    <Send className="mr-2 h-4 w-4" />
                    Send to {recipientCount}{" "}
                    {recipientCount === 1 ? "recipient" : "recipients"}
                  </>
                )}
              </Button>
            </CardContent>
          </Card>
        </div>

        {/* Templates & Info Sidebar */}
        <div className="space-y-6">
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
                  className="w-full justify-start"
                  onClick={() => handleTemplateSelect(template.id)}
                >
                  <FileText className="mr-2 h-4 w-4" />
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
                    <p className="text-sm text-muted-foreground">Unlimited</p>
                  ) : (
                    <>
                      <div className="flex items-center justify-between text-sm">
                        <span>Used</span>
                        <span className="font-medium">
                          {quotaStatus.current} / {quotaStatus.limit}
                        </span>
                      </div>
                      <Progress value={quotaStatus.percentUsed || 0} />
                      {quotaStatus.available !== undefined && (
                        <p className="text-xs text-muted-foreground">
                          {quotaStatus.available} remaining
                        </p>
                      )}
                    </>
                  )}
                </CardContent>
              </Card>
            )}
        </div>
      </div>

      {/* Sent Messages with Delivery Tracking */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <History className="h-5 w-5" />
                Sent Messages
              </CardTitle>
              <CardDescription>
                Track delivery status of your messages
              </CardDescription>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowSentMessages(!showSentMessages)}
            >
              {showSentMessages ? "Hide" : "Show"} History
            </Button>
          </div>
        </CardHeader>
        {showSentMessages && (
          <CardContent>
            {sentMessagesLoading ? (
              <div className="text-center py-8">
                <LoadingSpinner />
              </div>
            ) : sentMessages && sentMessages.length > 0 ? (
              <div className="space-y-3">
                {sentMessages.map(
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
                              <CheckCircle className="h-3 w-3 mr-1" />
                              Delivered
                            </Badge>
                          );
                        case "pending":
                          return (
                            <Badge variant="secondary">
                              <Clock className="h-3 w-3 mr-1" />
                              Pending
                            </Badge>
                          );
                        case "failed":
                          return (
                            <Badge variant="destructive">
                              <AlertTriangle className="h-3 w-3 mr-1" />
                              Failed
                            </Badge>
                          );
                        case "read":
                          return (
                            <Badge variant="default" className="bg-blue-500">
                              <Eye className="h-3 w-3 mr-1" />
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
                          return <Mail className="h-4 w-4" />;
                        case "sms":
                          return <Smartphone className="h-4 w-4" />;
                        case "whatsapp":
                          return <MessageCircle className="h-4 w-4" />;
                        default:
                          return <MessageSquare className="h-4 w-4" />;
                      }
                    };

                    return (
                      <div
                        key={message.id}
                        className="border rounded-lg p-4 space-y-2"
                      >
                        <div className="flex items-start justify-between">
                          <div className="flex-1">
                            <div className="flex items-center gap-2 mb-1">
                              {getChannelIcon(message.channel)}
                              <h3 className="font-semibold">
                                {message.subject || "No subject"}
                              </h3>
                              {getStatusBadge(message.status)}
                            </div>
                            <p className="text-sm text-muted-foreground line-clamp-2">
                              {message.body}
                            </p>
                            <div className="flex items-center gap-4 mt-2 text-xs text-muted-foreground">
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
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  }
                )}
              </div>
            ) : (
              <div className="text-center py-8 text-muted-foreground">
                <MessageSquare className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <p>No sent messages yet</p>
              </div>
            )}
          </CardContent>
        )}
      </Card>
    </div>
  );
}
