import { backendApi } from '../backend-api-client';

export interface FeeReminderRule {
  id: string;
  tenant_id: string;
  name: string;
  trigger_type: 'before_due' | 'on_due' | 'after_due';
  days_offset: number;
  message_template_id?: string;
  channels: string[];
  is_enabled: boolean;
  created_at: string;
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

export async function fetchFeeReminderRules(): Promise<FeeReminderRule[]> {
  const { data } = await backendApi.get<FeeReminderRule[]>('/finance/fee-reminders/rules');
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
  const { data } = await backendApi.get<FeeReminderLog[]>('/finance/fee-reminders/logs', {
    params: { ruleId, limit },
  });
  return data;
}

export async function fetchFeeReminderStats(): Promise<FeeReminderStats> {
  const { data } = await backendApi.get<FeeReminderStats>('/finance/fee-reminders/stats');
  return data;
}

export async function fetchMessageTemplates(
  type?: 'sms' | 'email' | 'whatsapp',
): Promise<MessageTemplate[]> {
  const { data } = await backendApi.get<MessageTemplate[]>('/finance/message-templates', {
    params: type ? { type } : undefined,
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
