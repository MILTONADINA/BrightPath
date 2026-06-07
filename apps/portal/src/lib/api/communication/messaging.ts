/**
 * Communication API — Messaging, Announcements, Notifications, Message Stats
 */

import { backendApi } from '../backendApi';

// ============================================================================
// TYPES
// ============================================================================

export interface Message {
  id: string;
  tenant_id: string;
  sender_id: string;
  subject: string;
  body: string;
  parent_message_id?: string | null;
  sent_at: string;
  created_at: string;
}

export interface MessageRecipient {
  id: string;
  message_id: string;
  recipient_id: string;
  read_at?: string | null;
  deleted_at?: string | null;
  created_at: string;
}

export interface Announcement {
  id: string;
  tenant_id: string;
  title: string;
  content: string;
  author_id: string;
  target_audience:
    | 'all'
    | 'all_parents'
    | 'all_staff'
    | 'all_students'
    | 'specific_grade'
    | 'specific_class'
    | 'custom';
  target_grade_id?: string | null;
  target_class_id?: string | null;
  priority: 'low' | 'normal' | 'high' | 'urgent';
  publish_at: string;
  expires_at?: string | null;
  is_published: boolean;
  channels: string[];
  created_at: string;
  updated_at: string;
}

export interface Notification {
  id: string;
  tenant_id?: string | null;
  user_id: string;
  title: string;
  message: string;
  type:
    | 'info'
    | 'success'
    | 'warning'
    | 'error'
    | 'announcement'
    | 'payment'
    | 'grade'
    | 'attendance';
  link_url?: string | null;
  read_at?: string | null;
  created_at: string;
}

export interface SendMessageInput {
  recipient_ids: string[];
  subject: string;
  body: string;
  parent_message_id?: string;
}

export interface CreateAnnouncementInput {
  title: string;
  content: string;
  target_audience: Announcement['target_audience'];
  target_grade_id?: string;
  target_class_id?: string;
  priority?: Announcement['priority'];
  publish_at?: string;
  expires_at?: string;
  channels?: string[];
}

// ============================================================================
// MESSAGING
// ============================================================================

export async function sendMessage(input: SendMessageInput, _senderId?: string) {
  const { data } = await backendApi.post<{ message: Message; recipients: MessageRecipient[] }>(
    '/communication/messages',
    input
  );
  return data;
}

// Backend `/communication/messages` row shape (Prisma include). Distinct from
// the portal `Message` display type used by the inbox page.
interface BackendMessageRow {
  id: string;
  sender_id?: string | null;
  subject?: string | null;
  body?: string | null;
  created_at: string;
  sent_at?: string | null;
  users?: { first_name?: string; last_name?: string } | null;
  message_recipients?: Array<{
    recipient_id?: string | null;
    read_at?: string | null;
    users?: { first_name?: string; last_name?: string } | null;
  }> | null;
}

interface InboxMessage {
  id: string;
  subject: string;
  content: string;
  sender_id?: string | null;
  is_read: boolean;
  created_at: string;
  sender?: { first_name?: string; last_name?: string };
  recipient?: { first_name?: string; last_name?: string };
}

// Unwrap a paginated `{ data, meta }` envelope (which itself may already have
// been unwrapped from `{ success, data }` by the backendApi interceptor).
function unwrapList<T>(payload: unknown): T[] {
  if (Array.isArray(payload)) return payload as T[];
  const inner = (payload as { data?: unknown } | null)?.data;
  return Array.isArray(inner) ? (inner as T[]) : [];
}

function toInboxMessage(row: BackendMessageRow, currentUserId: string): InboxMessage {
  const myRecipient = row.message_recipients?.find(
    (r) => r.recipient_id === currentUserId,
  );
  return {
    id: row.id,
    subject: row.subject ?? '',
    content: row.body ?? '',
    sender_id: row.sender_id,
    is_read: !!myRecipient?.read_at,
    created_at: row.created_at ?? row.sent_at ?? new Date().toISOString(),
    sender: row.users ?? undefined,
    recipient: row.message_recipients?.[0]?.users ?? undefined,
  };
}

// The backend `/communication/messages` endpoint returns every message where the
// user is sender OR recipient (no server-side inbox/sent split), so we fetch once
// and partition client-side.
async function fetchAllMessages(limit: number): Promise<BackendMessageRow[]> {
  const { data } = await backendApi.get('/communication/messages', {
    params: { limit },
  });
  return unwrapList<BackendMessageRow>(data);
}

export async function fetchInbox(userId: string, limit = 50): Promise<InboxMessage[]> {
  const rows = await fetchAllMessages(limit);
  return rows
    .filter((r) => r.sender_id !== userId)
    .map((r) => toInboxMessage(r, userId));
}

export async function fetchSentMessages(userId: string, limit = 50): Promise<InboxMessage[]> {
  const rows = await fetchAllMessages(limit);
  return rows
    .filter((r) => r.sender_id === userId)
    .map((r) => toInboxMessage(r, userId));
}

export async function markMessageRead(recipientRecordId: string): Promise<void> {
  // Backend exposes this as PATCH /communication/messages/:id/read.
  await backendApi.patch(`/communication/messages/${recipientRecordId}/read`);
}

export async function deleteMessage(recipientRecordId: string): Promise<void> {
  await backendApi.delete(`/communication/messages/${recipientRecordId}`);
}

// ============================================================================
// ANNOUNCEMENTS
// ============================================================================

export async function createAnnouncement(
  input: CreateAnnouncementInput,
  _authorId?: string
): Promise<Announcement> {
  const { data } = await backendApi.post<Announcement>('/communication/announcements', input);
  return data;
}

export async function fetchAnnouncements(
  params: {
    targetAudience?: string[];
    isPublished?: boolean;
    limit?: number;
  } = {}
): Promise<Announcement[]> {
  const { data } = await backendApi.get<Announcement[]>('/communication/announcements', {
    params: {
      targetAudience: params.targetAudience?.join(','),
      isPublished: params.isPublished,
      limit: params.limit,
    },
  });
  return data;
}

export async function updateAnnouncement(
  id: string,
  input: Partial<CreateAnnouncementInput>
): Promise<Announcement> {
  const { data } = await backendApi.patch<Announcement>(
    `/communication/announcements/${id}`,
    input
  );
  return data;
}

export async function deleteAnnouncement(id: string): Promise<void> {
  await backendApi.delete(`/communication/announcements/${id}`);
}

// ============================================================================
// NOTIFICATIONS
// ============================================================================

export async function fetchNotifications(userId: string, limit = 50): Promise<Notification[]> {
  const { data } = await backendApi.get<Notification[]>('/communication/notifications', {
    params: { userId, limit },
  });
  return data;
}

export async function markNotificationRead(id: string): Promise<void> {
  await backendApi.post(`/communication/notifications/${id}/read`);
}

export async function markAllNotificationsRead(userId: string): Promise<void> {
  await backendApi.post('/communication/notifications/read-all', { userId });
}

export async function createNotification(
  input: Omit<Notification, 'id' | 'created_at'>
): Promise<Notification> {
  const { data } = await backendApi.post<Notification>('/communication/notifications', input);
  return data;
}

export async function getUnreadNotificationCount(userId: string): Promise<number> {
  // Backend exposes this at /notifications/unread-count (user derived from JWT).
  const { data } = await backendApi.get<{ count: number }>(
    '/notifications/unread-count',
    { params: { userId } }
  );
  return Number(data?.count) || 0;
}

// ============================================================================
// MESSAGE STATS
// ============================================================================

export interface MessageStatsData {
  sent: number;
  received: number;
  unread: number;
  total: number;
}

export async function fetchMessageStats(): Promise<MessageStatsData> {
  const { data } = await backendApi.get<MessageStatsData>('/communication/messages/stats');
  return data;
}
