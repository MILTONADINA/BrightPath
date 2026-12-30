import { sendCompleteAudience } from './teacher-message-audience';
import { toast } from 'sonner';
import { WHATSAPP_CAPABILITY } from '@/lib/communication-channel-capabilities';
import { PARENTS_INCOMPLETE_MESSAGE } from '@/lib/api/teacher/parent-pagination';
import type { useSMS } from '@/hooks/useSMS';
import type { useWhatsApp } from '@/hooks/useWhatsApp';
import type { useMessages, useFeatureConfigurationPrompt } from '@/hooks/useMessages';
import type { useQuota } from '@/hooks/useQuota';
import type { MessageChannel, RecipientType } from './useTeacherMessagesLogic';

type Parent = { id: string; user_id?: unknown; email?: string; phone?: string };
export interface TeacherMessageDelivery {
  channel: MessageChannel;
  recipientType: RecipientType;
  selectedClassId: string;
  selectedRecipients: string[];
  subject: string;
  body: string;
  parentsIncomplete: boolean;
  recipientCount: number;
  allParents: Parent[] | undefined;
  classParents: Parent[] | undefined;
  tenantId: string;
  quotaStatus: ReturnType<typeof useQuota>['status'];
  sendSMSAsync: ReturnType<typeof useSMS>['sendSMSAsync'];
  sendWhatsAppAsync: ReturnType<typeof useWhatsApp>['sendWhatsAppAsync'];
  sendMessage: ReturnType<typeof useMessages>['sendMessage'];
  checkAndPrompt: ReturnType<typeof useFeatureConfigurationPrompt>['checkAndPrompt'];
  smsConfigured: boolean;
  whatsappConfigured: boolean;
  setIsSending: (value: boolean) => void;
  clearDraft: () => void;
  invalidateHistory: () => void;
}

/** Complete audience admission happens before quota checks or any send effect. */
export async function deliverTeacherMessage(draft: TeacherMessageDelivery): Promise<void> {
  const {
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
    quotaStatus,
    checkAndPrompt,
    smsConfigured,
    whatsappConfigured,
    setIsSending,
    clearDraft,
  } = draft;
  if (parentsIncomplete) {
    toast.error(PARENTS_INCOMPLETE_MESSAGE);
    return;
  }
  if (channel === 'whatsapp' && !WHATSAPP_CAPABILITY.available) {
    toast.error(WHATSAPP_CAPABILITY.reason);
    return;
  }
  if (!subject.trim() || !body.trim()) {
    toast.error('Please fill in subject and message');
    return;
  }
  if (recipientType === 'class' && !selectedClassId) {
    toast.error('Please select a class');
    return;
  }
  if (recipientType === 'individual' && selectedRecipients.length === 0) {
    toast.error('Please select at least one recipient');
    return;
  }
  if (recipientCount === 0) {
    toast.error('No recipients found');
    return;
  }
  if (!quotaStatus) {
    toast.error('Unable to check quota. Please try again.');
    return;
  }
  if (!quotaStatus.unlimited) {
    if (!quotaStatus.allowed) {
      toast.error(`Quota exceeded. You've reached your ${channel.toUpperCase()} limit.`);
      return;
    }
    if (quotaStatus.available !== undefined && quotaStatus.available < recipientCount) {
      toast.error(
        `Insufficient quota. You need ${recipientCount} messages but only have ${quotaStatus.available} remaining.`
      );
      return;
    }
  }
  setIsSending(true);
  try {
    let recipients = recipientType === 'class' ? classParents || [] : allParents || [];
    if (recipientType === 'individual') {
      const loaded = new Map<string, Parent>();
      for (const parent of [...(allParents || []), ...(classParents || [])]) {
        if (parent.id && !loaded.has(parent.id)) loaded.set(parent.id, parent);
      }
      recipients = selectedRecipients.map((id) => loaded.get(id)).filter((p): p is Parent => !!p);
    }
    if (channel === 'sms' || channel === 'whatsapp') {
      const configured = await checkAndPrompt(channel);
      if (!configured && !(channel === 'sms' ? smsConfigured : whatsappConfigured)) return;
      const to = recipients.map((r) => r.phone).filter((p): p is string => !!p);
      if (!to.length) {
        toast.error('No phone numbers found');
        return;
      }
      await sendCompleteAudience(to, (batch) => {
        const input = { tenant_id: draft.tenantId, to: batch, message: body };
        return channel === 'sms' ? draft.sendSMSAsync(input) : draft.sendWhatsAppAsync(input);
      });
      if (channel === 'sms') toast.success(`SMS sent to ${to.length} recipients`);
      draft.invalidateHistory();
    } else {
      // Inbox writes require profiles.id (user_id), not the guardians row PK.
      const addressable = recipients.filter(
        (r): r is Parent & { user_id: string } =>
          typeof r.user_id === 'string' && r.user_id.length > 0
      );
      const unreachable = recipients.length - addressable.length;
      if (!addressable.length) {
        toast.error(
          'No selected parent has a portal account, so no in-app message can be delivered'
        );
        return;
      }
      await sendCompleteAudience(
        addressable.map((r) => r.user_id),
        (batch) => draft.sendMessage({ subject, body, recipients: batch })
      );
      if (unreachable > 0)
        toast.warning(
          `Message sent to ${addressable.length} parent(s); ${unreachable} have no portal account and were not messaged`
        );
    }
    clearDraft();
  } catch (error: unknown) {
    toast.error(
      `Failed to send message: ${error instanceof Error ? error.message : String(error)}`
    );
  } finally {
    setIsSending(false);
  }
}
