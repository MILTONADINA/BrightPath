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

export interface MessagePerson {
  id: string;
  first_name: string;
  last_name: string;
  photo_url?: string;
}

export interface MessageRecipient extends MessagePerson {
  read_at: string | null;
}

export interface MessageListItem {
  id: string;
  tenant_id: string;
  sender_id: string;
  recipient_id: string | null;
  subject: string;
  content: string;
  body: string;
  is_read: boolean;
  read_at: string | null;
  is_archived: boolean;
  status: 'read' | 'unread';
  parent_message_id: string | null;
  created_at: string;
  sent_at: string;
  sender: MessagePerson | null;
  recipient: MessageRecipient | null;
  recipients: MessageRecipient[];
  recipient_count: number;
}

// Backwards-compatible name for mailbox-list consumers only. Detail, thread,
// and create responses deliberately use their own wire contracts below.
export type Message = MessageListItem;

export interface MessageDetailRecipient {
  recipient_id: string;
  read_at: string | null;
  users: { first_name: string; last_name: string };
}

export interface MessageDetail {
  id: string;
  tenant_id: string;
  sender_id: string;
  subject: string;
  body: string;
  parent_message_id: string | null;
  sent_at: string;
  created_at: string;
  updated_at: string | null;
  users: { first_name: string; last_name: string; email?: string };
  message_recipients: MessageDetailRecipient[];
}

export interface MessageWriteResult {
  id: string;
  tenant_id?: string;
  sender_id?: string;
  subject?: string;
  body?: string;
  sent_at?: string;
  created_at?: string;
}

export interface MessagePageMeta {
  total: number;
  page: number;
  limit: number;
  hasMore: boolean;
}

export interface MessagePage {
  data: MessageListItem[];
  meta: MessagePageMeta;
}

export interface Conversation {
  id: string;
  participant_id: string;
  participant: { id: string; first_name: string; last_name: string; photo_url?: string };
  last_message: MessageListItem;
  unread_count: number;
}

export interface SendMessageInput {
  // Composer pages use recipients[] + body; the single recipient_id/content
  // form remains supported for older callers. Both map to CommCreateMessageDto.
  recipients?: string[];
  recipient_ids?: string[];
  recipient_id?: string;
  subject: string;
  body?: string;
  content?: string;
}

// ============================================
// API Functions
// ============================================

export async function fetchMessages(
  _userId: string,
  folder: 'inbox' | 'sent' | 'archived' = 'inbox',
  page = 1,
  limit = 25,
  search?: string,
): Promise<MessagePage> {
  // R36-04: the old GET /messages handler (RealTimeMessagesController) REQUIRES a
  // `conversationId` and rejects `folder` (forbidNonWhitelisted) -> 400 on every
  // call, so the parent /parent/messages inbox never loaded. The real inbox route
  // is GET /communication/messages. Preserve its inner page envelope; the
  // shared Axios interceptor has already removed only the global API wrapper.
  const term = search?.trim();
  const { data } = await backendApi.get<MessagePage>(
    '/communication/messages',
    {
      params: { folder, page, limit, ...(term ? { search: term } : {}) },
    },
  );
  return data;
}

export async function fetchMessageById(id: string): Promise<MessageDetail> {
  // R85: the old GET /messages/:id had no backend handler (404 on every detail
  // open). The live single-message route is GET /communication/messages/:id
  // (CommunicationMessagesReadController -> CommunicationService.getMessage),
  // role-gated and tenant-scoped from the JWT.
  const { data } = await backendApi.get<MessageDetail>(`/communication/messages/${id}`);
  return data;
}

export async function fetchMessageThread(parentMessageId: string): Promise<MessageDetail[]> {
  // R85: the old GET /messages/thread/:id had no backend handler. The live
  // thread route is GET /communication/messages/:id/thread (MessagesController
  // -> MessagesService.getThread), which returns { root, replies, totalReplies }.
  // The hook consumes a flat detail array, so flatten
  // root + replies in chronological order.
  const { data } = await backendApi.get<{
    root?: MessageDetail;
    replies?: MessageDetail[];
  }>(
    `/communication/messages/${parentMessageId}/thread`
  );
  const root = data?.root ? [data.root] : [];
  const replies = Array.isArray(data?.replies) ? data.replies : [];
  return [...root, ...replies];
}

export async function sendMessage(
  input: SendMessageInput,
  _senderId?: string
): Promise<MessageWriteResult> {
  // R36-04: the old POST /messages handler requires conversationId/content/
  // clientMessageId (RealTimeMessagesController) and rejected the composer payload
  // -> 400 on every send. Repoint to POST /communication/messages
  // (CommCreateMessageDto: { recipient_id, subject, body }). The
  // composer drives a `recipients[]` shape, so send one message per recipient.
  const recipientIds =
    (input.recipients?.length || input.recipient_ids?.length)
      ? (input.recipients ?? input.recipient_ids ?? [])
      : input.recipient_id
        ? [input.recipient_id]
        : [];
  if (recipientIds.length === 0) {
    throw new Error('No recipient specified');
  }
  const body = input.body ?? input.content ?? '';
  let last: MessageWriteResult | undefined;
  for (const recipientId of recipientIds) {
    const { data } = await backendApi.post<MessageWriteResult>('/communication/messages', {
      recipient_id: recipientId,
      subject: input.subject,
      body,
    });
    last = data;
  }
  return last as MessageWriteResult;
}

export async function markAsRead(id: string): Promise<void> {
  // Realigned to the inbox-message controller (messages table).
  await backendApi.post(`/communication/messages/${id}/read`);
}

export async function markAsUnread(id: string): Promise<void> {
  // Realigned to the inbox-message controller (messages table).
  await backendApi.post(`/communication/messages/${id}/unread`);
}

export async function archiveMessage(id: string): Promise<void> {
  // Stamps archived_at on the caller's message_recipients row (the column +
  // endpoint landed in the Wave D build-out).
  await backendApi.post(`/communication/messages/${id}/archive`);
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
): Promise<MessageDetail[]> {
  const { data } = await backendApi.get<MessageDetail[]>('/messages/search', { params: { query } });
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
  // Persists messaging consent via POST /messages/opt-ins/:userId
  // (MessagePrefsController -> MessageOptInsService.upsert), matching
  // UpdateOptInDto { channelType, optedIn }. The backend asserts self (IDOR
  // guard) and resolves tenant from the caller JWT, so _tenantId is unused here.
  await backendApi.post(`/messages/opt-ins/${userId}`, {
    channelType,
    optedIn,
  });
}

export async function fetchMessageDeliveryStatus(messageId: string): Promise<MessageDelivery[]> {
  const { data } = await backendApi.get<MessageDelivery[]>(
    `/messages/${messageId}/delivery-status`
  );
  return data;
}
