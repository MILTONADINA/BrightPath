export interface TeacherCourseItem {
  class_id: string;
  class_name: string;
  subject_name: string;
}
export interface ParentRecipient {
  id: string;
  full_name?: string;
  email?: string;
  phone?: string;
}
export interface ComposerQuotaStatus {
  allowed?: boolean;
  unlimited?: boolean;
  current?: number;
  limit?: number;
  available?: number;
  percentUsed?: number;
  reason?: string;
}
export interface TeacherMessageComposerProps {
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
  isSendingMessage: boolean;
  teacherCourses: TeacherCourseItem[] | undefined;
  classParents: ParentRecipient[] | null | undefined;
  allParents: ParentRecipient[] | null | undefined;
  parentsIncomplete?: boolean;
  recipientCount: number;
  quotaBlocked: boolean;
  aiLoading: boolean;
  aiAvailable: boolean;
  aiCapabilityLoading: boolean;
  aiCapabilityError: unknown;
  handleAISuggest: () => void;
  handleTemplateSelect: (id: string) => void;
  handleSend: () => void;
  quotaStatus?: ComposerQuotaStatus | null;
}
import type { MessageChannel, RecipientType } from '@/components/teacher/messages/types';
