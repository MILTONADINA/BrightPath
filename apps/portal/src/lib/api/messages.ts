/**
 * Messages API Service
 *
 * Handles internal messaging between users.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 */

import { backendApi } from './backendApi';

// ============================================
// Types
// ============================================

export interface Message {
  id: string;
  tenant_id: string;
  sender_id: string;
  recipient_id: string;
  subject: string;
  content: string;
  is_read: boolean;
  read_at?: string;
  is_archived: boolean;
  parent_message_id?: string;
  attachment_urls?: string[];
  created_at: string;
  sender?: { id: string; first_name: string; last_name: string; photo_url?: string };
  recipient?: { id: string; first_name: string; last_name: string; photo_url?: string };
}

export interface Conversation {
  id: string;
  participant_id: string;
  participant: { id: string; first_name: string; last_name: string; photo_url?: string };
  last_message: Message;
  unread_count: number;
}

export interface SendMessageInput {
  recipient_id: string;
  subject: string;
  content: string;
  parent_message_id?: string;
  attachment_urls?: string[];
}

// ============================================
// API Functions
// ============================================

export async function fetchMessages(
  _userId: string,
  folder: 'inbox' | 'sent' | 'archived' = 'inbox'
): Promise<Message[]> {
  const { data } = await backendApi.get<Message[]>('/messages', { params: { folder } });
  return data;
}

export async function fetchMessageById(id: string): Promise<Message> {
  const { data } = await backendApi.get<Message>(`/messages/${id}`);
  return data;
}

export async function fetchMessageThread(parentMessageId: string): Promise<Message[]> {
  const { data } = await backendApi.get<Message[]>(`/messages/thread/${parentMessageId}`);
  return data;
}

export async function sendMessage(
  input: SendMessageInput,
  _senderId?: string
): Promise<Message> {
  const { data } = await backendApi.post<Message>('/messages', input);
  return data;
}

export async function markAsRead(id: string): Promise<void> {
  await backendApi.post(`/messages/${id}/read`);
}

export async function markAsUnread(id: string): Promise<void> {
  await backendApi.post(`/messages/${id}/unread`);
}

export async function archiveMessage(id: string): Promise<void> {
  await backendApi.post(`/messages/${id}/archive`);
}

export async function deleteMessage(id: string): Promise<void> {
  await backendApi.delete(`/communication/messages/${id}`);
}

export async function getUnreadCount(_userId?: string): Promise<number> {
  const { data } = await backendApi.get<{ count: number }>('/messages/unread-count');
  return data.count;
}

export async function searchMessages(
  _userId: string,
  query: string
): Promise<Message[]> {
  const { data } = await backendApi.get<Message[]>('/messages/search', { params: { query } });
  return data;
}

// ============================================
// Message Channels & Opt-ins
// ============================================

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

export async function fetchMessageChannels(_tenantId?: string): Promise<MessageChannel[]> {
  // NOTE: GET /messages/channels does not exist on the backend yet — degrade to [].
  try {
    const { data } = await backendApi.get<MessageChannel[]>('/messages/channels');
    return asArray<MessageChannel>(data);
  } catch {
    return [];
  }
}

export async function fetchMessageOptIns(userId: string): Promise<MessageOptIn[]> {
  // NOTE: GET /messages/opt-ins/:userId does not exist on the backend yet — degrade to [].
  try {
    const { data } = await backendApi.get<MessageOptIn[]>(`/messages/opt-ins/${userId}`);
    return asArray<MessageOptIn>(data);
  } catch {
    return [];
  }
}

export async function updateMessageOptIn(
  userId: string,
  _tenantId: string,
  channelType: 'sms' | 'whatsapp' | 'push',
  optedIn: boolean
): Promise<void> {
  await backendApi.post(`/messages/opt-ins/${userId}`, { channelType, optedIn });
}

export async function fetchMessageDeliveryStatus(messageId: string): Promise<MessageDelivery[]> {
  const { data } = await backendApi.get<MessageDelivery[]>(
    `/messages/${messageId}/delivery-status`
  );
  return data;
}
