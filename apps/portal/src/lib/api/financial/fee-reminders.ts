import { backendApi } from '../backend-api-client';
import type { BoundedPage } from '../bounded-page';
import { unwrapPage } from '../pagination';
import { hasValidInteractivePageMeta } from './interactive-page-validation';
import {
  isWireIsoDateTime,
  isWireNonNegativeInteger,
  isWireRecord,
  isWireString,
  isWireUuid,
  firstPageMatchesMeta,
  hasUniqueWireIds,
  pageLengthFitsMeta,
} from './wire-response-validation';

export interface FeeReminderRule {
  id: string;
  tenant_id: string;
  name: string;
  trigger_type: 'before_due' | 'on_due' | 'after_due';
  days_offset: number;
  message_template_id?: string;
  channels: string[];
  is_enabled: boolean;
  created_at: string | null;
}

export interface FeeReminderLog {
  id: string;
  rule_id: string;
  student_id: string;
  sent_at: string;
  channel: string;
  status: 'sent' | 'failed' | 'delivered';
  error?: string;
}

export interface FeeReminderStats {
  total_sent: number;
  total_delivered: number;
  total_failed: number;
  delivery_rate: number;
}

export interface MessageTemplate {
  id: string;
  tenant_id: string;
  name: string;
  type: 'sms' | 'email' | 'whatsapp';
  category?: string;
  subject?: string;
  body: string;
  variables: string[];
  is_default: boolean;
  created_at: string;
}

/** Template channel; the fee-reminder hooks call this the template category. */
export type MessageTemplateCategory = MessageTemplate['type'];

export interface FeeReminderRulesPage {
  data: FeeReminderRule[];
  meta: {
    total: number;
    limit: number;
    hasMore: boolean;
    nextCursor: string | null;
    activeTotal: number;
    generation: string;
  };
}

const REMINDER_TRIGGERS = new Set(['before_due', 'on_due', 'after_due']);
const REMINDER_CHANNELS = new Set(['email', 'sms', 'whatsapp']);

function hasValidReminderRule(value: unknown): value is FeeReminderRule {
  return (
    isWireRecord(value) &&
    isWireUuid(value.id) &&
    isWireUuid(value.tenant_id) &&
    isWireString(value.name, { maxLength: 200 }) &&
    typeof value.trigger_type === 'string' &&
    REMINDER_TRIGGERS.has(value.trigger_type) &&
    isWireNonNegativeInteger(value.days_offset) &&
    value.days_offset <= 365 &&
    (value.message_template_id === undefined ||
      isWireUuid(value.message_template_id)) &&
    Array.isArray(value.channels) &&
    value.channels.every(
      (channel) => typeof channel === 'string' && REMINDER_CHANNELS.has(channel),
    ) &&
    typeof value.is_enabled === 'boolean' &&
    (value.created_at === null || isWireIsoDateTime(value.created_at))
  );
}

export async function fetchFeeReminderRules(params?: {
  limit?: number;
  after?: string;
}): Promise<FeeReminderRulesPage> {
  const requestParams = {
    limit: params?.limit ?? 100,
    ...(params?.after ? { after: params.after } : {}),
  };
  const { data } = await backendApi.get<FeeReminderRulesPage>(
    '/finance/fee-reminders/rules',
    { params: requestParams },
  );
  if (
    !data ||
    !Array.isArray(data.data) ||
    !hasUniqueWireIds(data.data) ||
    !hasValidInteractivePageMeta(data.meta, { requireGeneration: true }) ||
    !isWireNonNegativeInteger(data.meta.activeTotal) ||
    data.meta.activeTotal > data.meta.total ||
    !pageLengthFitsMeta(data.data, data.meta as { limit: number; total: number }) ||
    (!params?.after &&
      !firstPageMatchesMeta(
        data.data,
        data.meta as { hasMore: boolean; limit: number; total: number },
      )) ||
    !data.data.every(hasValidReminderRule)
  ) {
    throw new Error('Invalid fee-reminder rules page response');
  }
  return data;
}

export async function createFeeReminderRule(
  rule: Omit<FeeReminderRule, 'id' | 'tenant_id' | 'created_at'>,
): Promise<FeeReminderRule> {
  const { data } = await backendApi.post<FeeReminderRule>('/finance/fee-reminders/rules', rule);
  return data;
}

export async function updateFeeReminderRule(
  ruleId: string,
  updates: Partial<FeeReminderRule>,
): Promise<FeeReminderRule> {
  const { data } = await backendApi.patch<FeeReminderRule>(
    `/finance/fee-reminders/rules/${ruleId}`,
    updates,
  );
  return data;
}

export async function deleteFeeReminderRule(ruleId: string): Promise<void> {
  await backendApi.delete(`/finance/fee-reminders/rules/${ruleId}`);
}

export async function toggleFeeReminderRule(ruleId: string, enabled: boolean): Promise<void> {
  await backendApi.post(`/finance/fee-reminders/rules/${ruleId}/toggle`, { enabled });
}

export async function fetchFeeReminderLogs(
  ruleId?: string,
  limit = 100,
): Promise<FeeReminderLog[]> {
  // Bounded recent window (INV-TRUTH-022): the server returns one page and
  // reports hasMore; this view is a recent-activity list, not a full history.
  const { data } = unwrapPage(
    await backendApi.get<FeeReminderLog[]>('/finance/fee-reminders/logs', {
      params: { ruleId, limit },
    }),
  );
  return data;
}

export async function fetchFeeReminderStats(): Promise<FeeReminderStats> {
  const { data } = await backendApi.get<FeeReminderStats>('/finance/fee-reminders/stats');
  return data;
}

export async function fetchMessageTemplates(
  type?: 'sms' | 'email' | 'whatsapp',
): Promise<BoundedPage<MessageTemplate>> {
  const { data } = await backendApi.get<BoundedPage<MessageTemplate>>('/finance/message-templates', {
    params: { ...(type ? { type } : {}), limit: 100 },
  });
  return data;
}

export async function createMessageTemplate(
  template: Omit<MessageTemplate, 'id' | 'tenant_id' | 'created_at'>,
): Promise<MessageTemplate> {
  const { data } = await backendApi.post<MessageTemplate>('/finance/message-templates', template);
  return data;
}

export async function updateMessageTemplate(
  templateId: string,
  updates: Partial<MessageTemplate>,
): Promise<MessageTemplate> {
  const { data } = await backendApi.patch<MessageTemplate>(
    `/finance/message-templates/${templateId}`,
    updates,
  );
  return data;
}

export async function deleteMessageTemplate(templateId: string): Promise<void> {
  await backendApi.delete(`/finance/message-templates/${templateId}`);
}

export async function triggerFeeReminders(
  ruleId?: string,
): Promise<{ triggered: number; errors: number }> {
  const { data } = await backendApi.post<{ triggered: number; errors: number }>(
    '/finance/fee-reminders/trigger',
    { ruleId },
  );
  return data;
}
