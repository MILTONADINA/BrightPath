/**
 * Communication API — Messaging, Announcements, Notifications, Message Stats
 */

import { backendApi } from '../backendApi';
import { fetchMailboxRows } from './mailbox-pages';
import {
  toAnnouncementQuery,
  type AnnouncementQueryParams,
} from './announcement-query';

export type { AnnouncementQueryParams } from './announcement-query';

// Notifications live in their own module (portal files cap at 300 lines);
// re-exported so '@/lib/api/communication' keeps one public surface.
export * from './notifications';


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

// Backend `/communication/messages` list-item shape — CommMessageListItemDto,
// which `messages-list.helper.ts#toListItem` builds. It is NOT a raw Prisma row:
// the sender arrives as `sender`, the body as `content`, and `is_read` is
// resolved server-side for the requested folder. The legacy Prisma-include keys
// (`users`, `message_recipients`) are kept as an optional fallback so an older
// deployment still decodes, but they are no longer what the server sends.
interface BackendMessageRow {
  id: string;
  sender_id?: string | null;
  subject?: string | null;
  content?: string | null;
  body?: string | null;
  is_read?: boolean;
  created_at: string;
  sent_at?: string | null;
  sender?: { first_name?: string; last_name?: string } | null;
  recipient?: { first_name?: string; last_name?: string } | null;
  users?: { first_name?: string; last_name?: string } | null;
  message_recipients?: Array<{
    recipient_id?: string | null;
    read_at?: string | null;
    users?: { first_name?: string; last_name?: string } | null;
  }> | null;
}

export interface InboxMessage {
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
  // `is_read` is authoritative when the server sends it (it knows which folder
  // was asked for). The legacy fallback still needs the caller's id to find the
  // caller's own delivery row.
  const myRecipient = row.message_recipients?.find(
    (r) => r.recipient_id === currentUserId,
  );
  return {
    id: row.id,
    subject: row.subject ?? '',
    content: row.content ?? row.body ?? '',
    sender_id: row.sender_id,
    is_read: typeof row.is_read === 'boolean' ? row.is_read : !!myRecipient?.read_at,
    created_at: row.created_at ?? row.sent_at ?? new Date().toISOString(),
    sender: row.sender ?? row.users ?? undefined,
    recipient: row.recipient ?? row.message_recipients?.[0]?.users ?? undefined,
  };
}

// The mailbox split is SERVER-side (`CommMessagesQueryDto.folder`), and the page
// renders these lists' lengths as the Inbox/Sent/Unread totals — so both views
// ask for their own folder and follow `meta.hasMore` to exhaustion instead of
// counting one capped page (INV-TRUTH-004). `limit` is the page size, not a cap
// on the answer.
export async function fetchInbox(userId: string, limit = 50): Promise<InboxMessage[]> {
  const rows = await fetchMailboxRows<BackendMessageRow>('inbox', limit);
  return rows.map((r) => toInboxMessage(r, userId));
}

export async function fetchSentMessages(userId: string, limit = 50): Promise<InboxMessage[]> {
  const rows = await fetchMailboxRows<BackendMessageRow>('sent', limit);
  // The sent folder is `sender_id = caller`; a row from anyone else means the
  // response is not the caller's mailbox, which must fail loudly rather than be
  // rendered as their sent mail.
  const foreign = rows.find((r) => r.sender_id != null && r.sender_id !== userId);
  if (foreign) {
    throw new Error(
      `GET /communication/messages?folder=sent returned message ${foreign.id} sent by another user`,
    );
  }
  return rows.map((r) => toInboxMessage(r, userId));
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

/**
 * The route paginates (`{ data, meta }`) and the backendApi interceptor unwraps
 * only the outer `{ success, data }` envelope, so the inner list must be
 * unwrapped here — returning the page object made the first `.map`/`.length` in
 * any consumer throw (INV-CONTRACT-004). Filters are validated against the DTO
 * whitelist before the request, so an unsupported filter fails as a clear error
 * instead of a 400 from `forbidNonWhitelisted` (INV-CONTRACT-009).
 */
export async function fetchAnnouncements(
  params: AnnouncementQueryParams = {}
): Promise<Announcement[]> {
  const { data } = await backendApi.get<Announcement[]>('/communication/announcements', {
    params: toAnnouncementQuery(params),
  });
  return unwrapList<Announcement>(data);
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
