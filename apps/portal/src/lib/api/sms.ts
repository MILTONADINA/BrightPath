/**
 * SMS API Service
 *
 * Handles SMS messaging and templates.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 */

import { backendApi } from './backendApi';

// ============================================
// Types
// ============================================

export interface SMSMessage {
  id: string;
  tenant_id: string;
  recipient_type: 'student' | 'guardian' | 'staff' | 'custom';
  recipient_id?: string;
  phone_number: string;
  message: string;
  status: 'pending' | 'sent' | 'delivered' | 'failed';
  sent_at?: string;
  delivered_at?: string;
  failure_reason?: string;
  template_id?: string;
  sent_by?: string;
  created_at: string;
  updated_at: string;
}

export interface SMSTemplate {
  id: string;
  tenant_id: string;
  name: string;
  category: string;
  content: string;
  variables?: string[];
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface SendSMSInput {
  recipient_type: SMSMessage['recipient_type'];
  recipient_id?: string;
  phone_number: string;
  message: string;
  template_id?: string;
}

// ============================================
// API Functions
// ============================================

export async function fetchSMSMessages(filters?: {
  status?: SMSMessage['status'];
  recipientType?: SMSMessage['recipient_type'];
  limit?: number;
}): Promise<SMSMessage[]> {
  const { data } = await backendApi.get<SMSMessage[]>('/sms/messages', { params: filters });
  return data;
}

export async function sendSMS(input: SendSMSInput, _senderId?: string): Promise<SMSMessage> {
  const { data } = await backendApi.post<SMSMessage>('/sms/send', input);
  return data;
}

export async function sendBulkSMS(
  messages: SendSMSInput[],
  _senderId?: string
): Promise<SMSMessage[]> {
  const { data } = await backendApi.post<SMSMessage[]>('/sms/send-bulk', { messages });
  return data;
}

export async function fetchSMSTemplates(category?: string): Promise<SMSTemplate[]> {
  const { data } = await backendApi.get<SMSTemplate[]>('/sms/templates', {
    params: { category },
  });
  return data;
}

export async function createSMSTemplate(
  input: Partial<SMSTemplate>
): Promise<SMSTemplate> {
  const { data } = await backendApi.post<SMSTemplate>('/sms/templates', input);
  return data;
}

export async function updateSMSTemplate(
  id: string,
  input: Partial<SMSTemplate>
): Promise<SMSTemplate> {
  const { data } = await backendApi.patch<SMSTemplate>(`/sms/templates/${id}`, input);
  return data;
}

export async function deleteSMSTemplate(id: string): Promise<void> {
  await backendApi.delete(`/sms/templates/${id}`);
}

export async function getSMSStats(): Promise<{
  total: number;
  sent: number;
  delivered: number;
  failed: number;
  pending: number;
}> {
  const { data } = await backendApi.get<{
    total: number;
    sent: number;
    delivered: number;
    failed: number;
    pending: number;
  }>('/sms/stats');
  return data;
}

// ============================================
// Edge Function SMS (for useSMS hook)
// ============================================

export interface SendEdgeSMSParams {
  tenant_id: string;
  to: string | string[];
  message: string;
  notification_id?: string;
}

export interface SendEdgeSMSResult {
  success: true;
  sent: number;
  failed: number;
}

interface SendSmsRecipientResult {
  success: boolean;
  error?: string;
}

export async function sendEdgeFunctionSMS(
  params: SendEdgeSMSParams
): Promise<SendEdgeSMSResult> {
  // Maps onto the real route POST /sms/send (SendSmsDto). tenant_id and
  // notification_id are derived/unused server-side and would trip the global
  // forbidNonWhitelisted ValidationPipe, so they are dropped here. The route
  // returns SendSmsResult[] (per-recipient), so we normalize a 2xx response to
  // an honest dispatch tally. Per-recipient failures intentionally arrive in
  // a 2xx envelope, so HTTP success alone is not evidence that an SMS was sent.
  const recipients = (Array.isArray(params.to) ? params.to : [params.to]).map(
    (phone) => ({ phone })
  );
  const { data } = await backendApi.post<SendSmsRecipientResult[]>('/sms/send', {
    recipients,
    message: params.message,
  });
  const results = Array.isArray(data) ? data : [];
  const sent = results.filter((result) => result.success).length;
  const failed = recipients.length - sent;
  if (sent === 0) {
    const errors = [...new Set(results.map((result) => result.error).filter(Boolean))];
    throw new Error(errors.join('; ') || 'SMS delivery failed for all recipients');
  }
  return { success: true, sent, failed };
}

// ============================================
// Group / Bulk SMS (server-resolved recipients)
// ============================================

export type SmsRecipientGroup = 'all_parents' | 'class' | 'grade_level' | 'custom';

export interface SendBulkGroupSMSParams {
  recipientType: SmsRecipientGroup;
  message: string;
  // Class / grade_level groups resolve recipients by these ids server-side.
  filterIds?: string[];
}

export interface BulkSMSResult {
  sent: number;
  failed: number;
}

/**
 * Send to a SERVER-RESOLVED recipient group. The backend (/sms/send-bulk)
 * looks up the phone numbers for the chosen group (all parents, a class,
 * a grade level) scoped to the JWT tenant, so the client never has to
 * enumerate recipients. Returns the dispatch tally.
 */
export async function sendBulkGroupSMS(
  params: SendBulkGroupSMSParams
): Promise<BulkSMSResult> {
  const { data } = await backendApi.post<BulkSMSResult>('/sms/send-bulk', params);
  return data;
}
