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
  // 'read' mirrors the backend DeliveryStatusDto union (FR-014): a recipient read
  // acknowledgement, which is not delivery evidence.
  status: 'pending' | 'sent' | 'delivered' | 'read' | 'failed' | 'bounced';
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
  // A rejected channel read is not an empty registry; propagate it so React
  // Query can expose a distinct error state (INV-TRUTH-001).
  const { data } = await backendApi.get<MessageChannel[]>('/messages/channels');
  return asArray<MessageChannel>(data);
}

export async function fetchMessageOptIns(userId: string): Promise<MessageOptIn[]> {
  // A failed consent read must not masquerade as an empty opt-in set, because
  // that is displayed as the user's persisted preference (INV-TRUTH-001).
  const { data } = await backendApi.get<MessageOptIn[]>(
    `/messages/opt-ins/${userId}`,
  );
  return asArray<MessageOptIn>(data);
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
