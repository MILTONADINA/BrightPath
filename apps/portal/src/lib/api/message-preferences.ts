/**
 * Message channels, opt-ins, and delivery status API.
 */

import { backendApi } from './backendApi';

export interface MessageChannel {
  id: string;
  tenant_id: string;
  channel_type: 'in_app' | 'email' | 'sms' | 'whatsapp' | 'push';
  provider: string | null;
  is_active: boolean;
  created_at: string;
}

export interface MessageOptIn {
  id: string;
  user_id: string;
  channel_type: 'sms' | 'whatsapp' | 'push';
  opted_in: boolean;
  consented_at: string | null;
  revoked_at: string | null;
}

export interface MessageDelivery {
  id: string;
  message_id: string;
  recipient_id: string;
  channel_type: string;
  status: 'pending' | 'sent' | 'delivered' | 'failed' | 'bounced';
  sent_at: string | null;
  delivered_at: string | null;
  error_message: string | null;
}

function asArray<T>(payload: unknown): T[] {
  if (Array.isArray(payload)) return payload as T[];
  const inner = (payload as { data?: unknown } | null)?.data;
  return Array.isArray(inner) ? (inner as T[]) : [];
}

export async function fetchMessageChannels(
  _tenantId?: string,
): Promise<MessageChannel[]> {
  // GET /messages/channels (MessagePrefsController) returns [] until the channel
  // registry is backed; the try/catch degrades only on genuine errors.
  try {
    const { data } = await backendApi.get<MessageChannel[]>('/messages/channels');
    return asArray<MessageChannel>(data);
  } catch {
    return [];
  }
}

export async function fetchMessageOptIns(userId: string): Promise<MessageOptIn[]> {
  // GET /messages/opt-ins/:userId (MessagePrefsController) returns the caller's
  // real opt-ins; the try/catch degrades only on genuine errors.
  try {
    const { data } = await backendApi.get<MessageOptIn[]>(
      `/messages/opt-ins/${userId}`,
    );
    return asArray<MessageOptIn>(data);
  } catch {
    return [];
  }
}

export async function updateMessageOptIn(
  userId: string,
  _tenantId: string,
  channelType: 'sms' | 'whatsapp' | 'push',
  optedIn: boolean,
): Promise<void> {
  // Persists messaging consent via POST /messages/opt-ins/:userId
  // (MessagePrefsController -> MessageOptInsService.upsert), matching
  // UpdateOptInDto { channelType, optedIn }. The backend asserts self (IDOR
  // guard) and resolves tenant from the caller JWT, so _tenantId is unused here.
  await backendApi.post(`/messages/opt-ins/${userId}`, {
    channelType,
    optedIn,
  });
}

export async function fetchMessageDeliveryStatus(
  messageId: string,
): Promise<MessageDelivery[]> {
  const { data } = await backendApi.get<MessageDelivery[]>(
    `/messages/${messageId}/delivery-status`,
  );
  return data;
}
