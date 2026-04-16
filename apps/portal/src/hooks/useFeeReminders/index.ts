/**
 * Fee Reminders hooks (barrel)
 */

// Re-export types from API
export type {
  FeeReminderRule,
  FeeReminderLog,
  MessageTemplate,
  MessageTemplateCategory,
} from "@/lib/api/financial";

export type { CreateRuleInput } from './rules';
export {
  useFeeReminderRules,
  useCreateFeeReminderRule,
  useUpdateFeeReminderRule,
  useDeleteFeeReminderRule,
  useToggleFeeReminderRule,
} from './rules';

export type { CreateTemplateInput } from './logs-templates';
export {
  useFeeReminderLogs,
  useFeeReminderStats,
  useMessageTemplates,
  useCreateMessageTemplate,
  useUpdateMessageTemplate,
  useDeleteMessageTemplate,
  useTriggerFeeReminders,
} from './logs-templates';
