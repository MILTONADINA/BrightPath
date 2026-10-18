/**
 * Hook: all business logic for TeacherMessages page.
 * Extracted from TeacherMessages.tsx (923 lines → hook + JSX).
 */
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { useSMS } from "@/hooks/useSMS";
import { useWhatsApp } from "@/hooks/useWhatsApp";
import { useQuota } from "@/hooks/useQuota";
import { useTeacherClassesWithDetails } from "@/hooks/useTeacher";
import { useAIMessageDraft } from "@/hooks/useAI";
import { useMessages, useFeatureConfigurationPrompt } from "@/hooks/useMessages";
import { fetchClassParents } from "@/lib/api/students";
import { fetchAllParents as fetchTeacherParents } from "@/lib/api/teacher";
import { fetchSentNotifications } from "@/lib/api/notifications";
import { toast } from "sonner";
import { WHATSAPP_CAPABILITY } from "@/lib/communication-channel-capabilities";

export type MessageChannel = "email" | "sms" | "whatsapp";
export type RecipientType = "all_parents" | "class" | "individual";

export interface MessageTemplate {
  id: string;
  name: string;
  subject: string;
  body: string;
  channel: MessageChannel;
}

export interface SentMessage {
  id: string;
  subject?: string;
  body?: string;
  channel?: string;
  status?: string;
  created_at: string;
  sent_at?: string;
  metadata?: Record<string, unknown>;
}

export const MESSAGE_TEMPLATES: MessageTemplate[] = [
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

export function useTeacherMessagesLogic() {
  const { profile, user } = useAuth();
  const queryClient = useQueryClient();
  const { sendSMSAsync, isLoading: smsLoading } = useSMS();
  const { sendWhatsAppAsync, isLoading: whatsappLoading } = useWhatsApp();
  const { checkAndPrompt, smsConfigured, whatsappConfigured } =
    useFeatureConfigurationPrompt();
  const emailQuota = useQuota("email_messages");
  const smsQuota = useQuota("sms_messages");
  const whatsappQuota = useQuota("whatsapp_messages");
  const {
    suggestMessage,
    isLoading: aiLoading,
    isAvailable: aiAvailable,
    isCapabilityLoading: aiCapabilityLoading,
    capabilityError: aiCapabilityError,
  } = useAIMessageDraft();

  const { messages: sentMessagesList, isLoading: messagesLoading, sendMessage, isSending: isSendingMessageHook, error: messagesError, refetch: refetchMessages } = useMessages({ type: 'sent' });

  const [channel, setChannel] = useState<MessageChannel>("email");
  const [recipientType, setRecipientType] = useState<RecipientType>("all_parents");
  const [selectedClassId, setSelectedClassId] = useState<string>("");
  const [selectedRecipients, setSelectedRecipients] = useState<string[]>([]);
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [selectedTemplate, setSelectedTemplate] = useState<string>("");
  const [isSending, setIsSending] = useState(false);
  const [showSentMessages, setShowSentMessages] = useState(false);

  const { data: teacherCourses, isLoading: coursesLoading } =
    useTeacherClassesWithDetails(user?.id, profile?.tenant_id ?? undefined);

  const { data: classParents, isLoading: parentsLoading } = useQuery({
    queryKey: ["class-parents", selectedClassId],
    queryFn: () => fetchClassParents(selectedClassId),
    enabled: !!selectedClassId && recipientType === "class",
  });

  const { data: allParents, isLoading: allParentsLoading } = useQuery({
    queryKey: ["all-parents", profile?.school_id],
    queryFn: () => fetchTeacherParents(profile?.school_id || ""),
    // Needed for the "all_parents" send AND to populate the "individual"
    // recipient checkbox list (TeacherMessageComposer renders from allParents).
    enabled:
      (recipientType === "all_parents" || recipientType === "individual") &&
      !!profile?.school_id,
  });

  const { data: notificationHistory, isLoading: notificationsLoading } = useQuery({
    queryKey: ["sent-notifications", profile?.id],
    queryFn: () => fetchSentNotifications(profile?.id || ""),
    enabled: !!profile?.id,
  });

  const isLoading = coursesLoading || parentsLoading || allParentsLoading || messagesLoading || notificationsLoading;
  const isSendingMessage = smsLoading || whatsappLoading || isSending || isSendingMessageHook;

  const recipientCount =
    recipientType === "all_parents"
      ? allParents?.length || 0
      : recipientType === "class"
        ? classParents?.length || 0
        : selectedRecipients.length;

  const quotaStatus =
    channel === "email" ? emailQuota.status : channel === "sms" ? smsQuota.status : whatsappQuota.status;
  const quotaBlocked = Boolean(
    quotaStatus && !quotaStatus.unlimited && !quotaStatus.allowed,
  );

  const handleAISuggest = async () => {
    if (!subject.trim()) { toast.error("Please enter a subject first"); return; }
    try {
      const result = await suggestMessage({ context: subject, recipientType: "parent", messageType: "announcement" });
      if (result?.text) { setBody(result.text); toast.success("Message suggestion applied"); }
    } catch { /* Error handled by hook */ }
  };

  const handleTemplateSelect = (templateId: string) => {
    const template = MESSAGE_TEMPLATES.find((t) => t.id === templateId);
    if (template) { setSubject(template.subject); setBody(template.body); setChannel(template.channel); setSelectedTemplate(templateId); }
  };

  const checkQuotaBeforeSend = async (): Promise<boolean> => {
    const quota = channel === "email" ? emailQuota : channel === "sms" ? smsQuota : whatsappQuota;
    if (!quota.status) { toast.error("Unable to check quota. Please try again."); return false; }
    if (quota.status.unlimited) return true;
    if (!quota.status.allowed) { toast.error(`Quota exceeded. You've reached your ${channel.toUpperCase()} limit.`); return false; }
    if (quota.status.available !== undefined && quota.status.available < recipientCount) {
      toast.error(`Insufficient quota. You need ${recipientCount} messages but only have ${quota.status.available} remaining.`);
      return false;
    }
    return true;
  };

  const handleSend = async () => {
    if (channel === "whatsapp" && !WHATSAPP_CAPABILITY.available) {
      toast.error(WHATSAPP_CAPABILITY.reason);
      return;
    }
    if (!subject.trim() || !body.trim()) { toast.error("Please fill in subject and message"); return; }
    if (recipientType === "class" && !selectedClassId) { toast.error("Please select a class"); return; }
    if (recipientType === "individual" && selectedRecipients.length === 0) { toast.error("Please select at least one recipient"); return; }
    if (recipientCount === 0) { toast.error("No recipients found"); return; }

    const canSend = await checkQuotaBeforeSend();
    if (!canSend) return;

    setIsSending(true);
    try {
      // `id` is the guardians row PK (an independently generated uuid), while
      // `user_id` is the linked portal account — the value that resolves to a
      // profiles row. Both endpoints behind these lists (/teacher/parents and
      // /teacher/classes/:id/parents) return both, so keep them apart here
      // instead of collapsing to `id`.
      type ParentInfo = { id: string; user_id?: string | null; email?: string; phone?: string };
      let recipients: ParentInfo[] = [];

      if (recipientType === "all_parents") {
        recipients = ((allParents as ParentInfo[]) || []).map((p) => ({ id: p.id, user_id: p.user_id, email: p.email, phone: p.phone }));
      } else if (recipientType === "class") {
        recipients = ((classParents as ParentInfo[]) || []).map((p) => ({ id: p.id, user_id: p.user_id, email: p.email, phone: p.phone }));
      } else {
        // "individual": the selected ids are checkboxes over already-loaded
        // parent lists (allParents drives the composer's checkbox list, with
        // classParents as a fallback). Resolve id/email/phone locally instead
        // of a dead round-trip to /users/profiles/by-ids (no such backend route).
        const loaded = new Map<string, ParentInfo>();
        for (const p of [...((allParents as ParentInfo[]) || []), ...((classParents as ParentInfo[]) || [])]) {
          if (p?.id && !loaded.has(p.id)) loaded.set(p.id, p);
        }
        recipients = selectedRecipients
          .map((id) => loaded.get(id))
          .filter((p): p is ParentInfo => !!p)
          .map((p) => ({ id: p.id, user_id: p.user_id, email: p.email, phone: p.phone }));
      }

      if (channel === "sms") {
        const isConfigured = await checkAndPrompt("sms");
        if (!isConfigured && !smsConfigured) return;
        const phoneNumbers = recipients.map((r) => r.phone).filter((p): p is string => !!p);
        if (phoneNumbers.length === 0) { toast.error("No phone numbers found"); return; }
        await sendSMSAsync({ tenant_id: profile?.tenant_id || "", to: phoneNumbers, message: body });
        toast.success(`SMS sent to ${phoneNumbers.length} recipients`);
      } else if (channel === "whatsapp") {
        const isConfigured = await checkAndPrompt("whatsapp");
        if (!isConfigured && !whatsappConfigured) return;
        const phoneNumbers = recipients.map((r) => r.phone).filter((p): p is string => !!p);
        if (phoneNumbers.length === 0) { toast.error("No phone numbers found"); return; }
        await sendWhatsAppAsync({ tenant_id: profile?.tenant_id || "", to: phoneNumbers, message: body });
      } else {
        // POST /communication/messages writes inbox rows keyed on profiles.id
        // and validates EVERY supplied id against profiles in the sender's
        // tenant — one unknown id rolls the whole transaction back with
        // "One or more recipients not found", so nobody is messaged. Guardian
        // PKs are not profile ids; only the linked account (user_id) is.
        // Guardians created by the student import have no linked account and
        // therefore no inbox: report them rather than poisoning the send.
        const addressable = recipients.filter(
          (r): r is ParentInfo & { user_id: string } => typeof r.user_id === "string" && r.user_id.length > 0,
        );
        const unreachable = recipients.length - addressable.length;
        if (addressable.length === 0) {
          toast.error("No selected parent has a portal account, so no in-app message can be delivered");
          return;
        }
        await sendMessage({ subject, body, recipients: addressable.map((r) => r.user_id) });
        if (unreachable > 0) {
          toast.warning(`Message sent to ${addressable.length} parent(s); ${unreachable} have no portal account and were not messaged`);
        }
        setSubject(""); setBody(""); setSelectedClassId(""); setSelectedRecipients([]); setSelectedTemplate("");
        return;
      }

      await queryClient.invalidateQueries({ queryKey: ["sent-notifications"] });
      setSubject(""); setBody(""); setSelectedClassId(""); setSelectedRecipients([]); setSelectedTemplate("");
    } catch (error: unknown) {
      toast.error(`Failed to send message: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      setIsSending(false);
    }
  };

  const messageHistory: SentMessage[] = (sentMessagesList || []).map((msg) => ({
    id: msg.id,
    subject: msg.subject,
    body: msg.body,
    channel: "email",
    status: msg.status,
    created_at: msg.created_at,
    sent_at: msg.sent_at,
  }));
  const notifications: SentMessage[] = (notificationHistory || []).map(
    (notification) => ({
      id: notification.id,
      subject: notification.subject,
      body: notification.body,
      channel: notification.channel,
      status: notification.status,
      created_at: notification.created_at,
      metadata: notification.metadata,
    }),
  );
  const allSentMessages = [...messageHistory, ...notifications].sort(
    (a, b) =>
      new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
  );

  return {
    profile, user, channel, setChannel, recipientType, setRecipientType,
    selectedClassId, setSelectedClassId, selectedRecipients, setSelectedRecipients,
    subject, setSubject, body, setBody, selectedTemplate, setSelectedTemplate,
    showSentMessages, setShowSentMessages, isLoading, isSendingMessage,
    teacherCourses, classParents, allParents, recipientCount, quotaBlocked,
    aiLoading, aiAvailable, aiCapabilityLoading, aiCapabilityError,
    handleAISuggest, handleTemplateSelect, handleSend, allSentMessages,
    messagesError, refetchMessages,
  };
}
