export interface TeacherCourseItem { class_id: string; class_name: string; subject_name: string; }
export interface ParentRecipient { id: string; full_name?: string; email?: string; phone?: string; }
export interface ComposerQuotaStatus { allowed?: boolean; unlimited?: boolean; current?: number; limit?: number; available?: number; percentUsed?: number; reason?: string; }
export interface TeacherMessageComposerProps {
  channel: string; setChannel: (v: string) => void;
  recipientType: string; setRecipientType: (v: string) => void;
  selectedClassId: string; setSelectedClassId: (v: string) => void;
  selectedRecipients: string[]; setSelectedRecipients: (v: string[]) => void;
  subject: string; setSubject: (v: string) => void;
  body: string; setBody: (v: string) => void;
  selectedTemplate: string; isSendingMessage: boolean;
  teacherCourses: TeacherCourseItem[] | undefined;
  classParents: ParentRecipient[] | null | undefined;
  allParents: ParentRecipient[] | null | undefined;
  recipientCount: number; quotaBlocked: boolean; aiLoading: boolean;
  aiAvailable: boolean; aiCapabilityLoading: boolean; aiCapabilityError: unknown;
  handleAISuggest: () => void; handleTemplateSelect: (id: string) => void; handleSend: () => void;
  quotaStatus?: ComposerQuotaStatus | null;
  // Permits extra props from `<TeacherMessageComposer {...logic} />` spread.
  [key: string]: unknown;
}
