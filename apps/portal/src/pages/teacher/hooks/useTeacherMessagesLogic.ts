/**
 * Hook: all business logic for TeacherMessages page.
 * Extracted from TeacherMessages.tsx (923 lines → hook + JSX).
 */
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { useSMS } from '@/hooks/useSMS';
import { useWhatsApp } from '@/hooks/useWhatsApp';
import { useQuota } from '@/hooks/useQuota';
import { useTeacherClassesWithDetails } from '@/hooks/useTeacher';
import { useAIMessageDraft } from '@/hooks/useAI';
import { useMessages, useFeatureConfigurationPrompt } from '@/hooks/useMessages';
import { fetchClassParents } from '@/lib/api/students';
import { fetchAllParents as fetchTeacherParents } from '@/lib/api/teacher';
import { fetchSentNotifications } from '@/lib/api/notifications';
import { toast } from 'sonner';
import { deliverTeacherMessage } from './teacher-message-delivery';

export type MessageChannel = 'email' | 'sms' | 'whatsapp';
export type RecipientType = 'all_parents' | 'class' | 'individual';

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
    id: 'attendance_reminder',
    name: 'Attendance Reminder',
    subject: 'Attendance Notice',
    body: 'Dear Parent/Guardian,\n\nThis is to inform you that your child was absent today. Please contact the school if you have any concerns.\n\nThank you.',
    channel: 'sms',
  },
  {
    id: 'grade_release',
    name: 'Grade Release Notification',
    subject: 'New Grades Available',
    body: 'Dear Parent/Guardian,\n\nNew grades for your child are now available. Please log in to view the report card.\n\nThank you.',
    channel: 'email',
  },
  {
    id: 'fee_reminder',
    name: 'Fee Reminder',
    subject: 'Fee Payment Reminder',
    body: 'Dear Parent/Guardian,\n\nThis is a reminder that fee payment is due. Please make payment at your earliest convenience.\n\nThank you.',
    channel: 'sms',
  },
  {
    id: 'general_announcement',
    name: 'General Announcement',
    subject: 'School Announcement',
    body: 'Dear Parent/Guardian,\n\nThis is a general announcement from the school. Please check your portal for details.\n\nThank you.',
    channel: 'whatsapp',
  },
];

export function useTeacherMessagesLogic() {
  const { profile, user } = useAuth();
  const queryClient = useQueryClient();
  const { sendSMSAsync, isLoading: smsLoading } = useSMS();
  const { sendWhatsAppAsync, isLoading: whatsappLoading } = useWhatsApp();
  const { checkAndPrompt, smsConfigured, whatsappConfigured } = useFeatureConfigurationPrompt();
  const emailQuota = useQuota('email_messages');
  const smsQuota = useQuota('sms_messages');
  const whatsappQuota = useQuota('whatsapp_messages');
  const {
    suggestMessage,
    isLoading: aiLoading,
    isAvailable: aiAvailable,
    isCapabilityLoading: aiCapabilityLoading,
    capabilityError: aiCapabilityError,
  } = useAIMessageDraft();

  const {
    messages: sentMessagesList,
    isLoading: messagesLoading,
    sendMessage,
    isSending: isSendingMessageHook,
    error: messagesError,
    refetch: refetchMessages,
  } = useMessages({ type: 'sent' });

  const [channel, setChannel] = useState<MessageChannel>('email');
  const [recipientType, setRecipientType] = useState<RecipientType>('all_parents');
  const [selectedClassId, setSelectedClassId] = useState<string>('');
  const [selectedRecipients, setSelectedRecipients] = useState<string[]>([]);
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [selectedTemplate, setSelectedTemplate] = useState<string>('');
  const [isSending, setIsSending] = useState(false);
  const [showSentMessages, setShowSentMessages] = useState(false);

  const { data: teacherCourses, isLoading: coursesLoading } = useTeacherClassesWithDetails(
    user?.id,
    profile?.tenant_id ?? undefined
  );

  const { data: classParents, isLoading: parentsLoading } = useQuery({
    queryKey: ['class-parents', selectedClassId],
    queryFn: () => fetchClassParents(selectedClassId),
    enabled: !!selectedClassId && recipientType === 'class',
  });

  const {
    data: allParents,
    isLoading: allParentsLoading,
    isSuccess: allParentsComplete,
    isFetching: allParentsFetching,
  } = useQuery({
    queryKey: ['all-parents', profile?.school_id],
    queryFn: () => fetchTeacherParents(profile?.school_id || ''),
    // Needed for the "all_parents" send AND to populate the "individual"
    // recipient checkbox list (TeacherMessageComposer renders from allParents).
    enabled:
      (recipientType === 'all_parents' || recipientType === 'individual') && !!profile?.school_id,
  });

  const parentsIncomplete =
    recipientType !== 'class' && (!allParentsComplete || allParentsFetching);

  const { data: notificationHistory, isLoading: notificationsLoading } = useQuery({
    queryKey: ['sent-notifications', profile?.id],
    queryFn: () => fetchSentNotifications(profile?.id || ''),
    enabled: !!profile?.id,
  });

  const isLoading =
    coursesLoading ||
    parentsLoading ||
    allParentsLoading ||
    messagesLoading ||
    notificationsLoading;
  const isSendingMessage = smsLoading || whatsappLoading || isSending || isSendingMessageHook;

  const recipientCount =
    recipientType === 'all_parents'
      ? allParents?.length || 0
      : recipientType === 'class'
        ? classParents?.length || 0
        : selectedRecipients.length;

  const quotaStatus =
    channel === 'email'
      ? emailQuota.status
      : channel === 'sms'
        ? smsQuota.status
        : whatsappQuota.status;
  const quotaBlocked = Boolean(quotaStatus && !quotaStatus.unlimited && !quotaStatus.allowed);

  const handleAISuggest = async () => {
    if (!subject.trim()) {
      toast.error('Please enter a subject first');
      return;
    }
    try {
      const result = await suggestMessage({
        context: subject,
        recipientType: 'parent',
        messageType: 'announcement',
      });
      if (result?.text) {
        setBody(result.text);
        toast.success('Message suggestion applied');
      }
    } catch {
      /* Error handled by hook */
    }
  };

  const handleTemplateSelect = (templateId: string) => {
    const template = MESSAGE_TEMPLATES.find((t) => t.id === templateId);
    if (template) {
      setSubject(template.subject);
      setBody(template.body);
      setChannel(template.channel);
      setSelectedTemplate(templateId);
    }
  };

  const handleSend = () =>
    deliverTeacherMessage({
      channel,
      recipientType,
      selectedClassId,
      selectedRecipients,
      subject,
      body,
      parentsIncomplete,
      recipientCount,
      allParents,
      classParents,
      tenantId: profile?.tenant_id || '',
      quotaStatus,
      sendSMSAsync,
      sendWhatsAppAsync,
      sendMessage,
      checkAndPrompt,
      smsConfigured,
      whatsappConfigured,
      setIsSending,
      clearDraft: () => {
        setSubject('');
        setBody('');
        setSelectedClassId('');
        setSelectedRecipients([]);
        setSelectedTemplate('');
      },
      invalidateHistory: () => {
        void queryClient.invalidateQueries({ queryKey: ['sent-notifications'] });
      },
    });

  const messageHistory: SentMessage[] = (sentMessagesList || []).map((msg) => ({
    id: msg.id,
    subject: msg.subject,
    body: msg.body,
    channel: 'email',
    status: msg.status,
    created_at: msg.created_at,
    sent_at: msg.sent_at,
  }));
  const notifications: SentMessage[] = (notificationHistory || []).map((notification) => ({
    id: notification.id,
    subject: notification.subject,
    body: notification.body,
    channel: notification.channel,
    status: notification.status,
    created_at: notification.created_at,
    metadata: notification.metadata,
  }));
  const allSentMessages = [...messageHistory, ...notifications].sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );

  return {
    profile,
    user,
    channel,
    setChannel,
    recipientType,
    setRecipientType,
    selectedClassId,
    setSelectedClassId,
    selectedRecipients,
    setSelectedRecipients,
    subject,
    setSubject,
    body,
    setBody,
    selectedTemplate,
    setSelectedTemplate,
    showSentMessages,
    setShowSentMessages,
    isLoading,
    isSendingMessage,
    teacherCourses,
    classParents,
    allParents,
    parentsIncomplete,
    recipientCount,
    quotaBlocked,
    aiLoading,
    aiAvailable,
    aiCapabilityLoading,
    aiCapabilityError,
    handleAISuggest,
    handleTemplateSelect,
    handleSend,
    allSentMessages,
    messagesError,
    refetchMessages,
  };
}
