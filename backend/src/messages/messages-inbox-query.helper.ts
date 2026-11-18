/** Types + pure mappers for the inbox-query surfaces (kept out of the service
 * to stay under the 200-line service cap). */

export type UserRef = {
  id: string;
  first_name: string;
  last_name: string;
  avatar_url: string | null;
} | null;

export interface InboxUserDto {
  id: string;
  first_name: string;
  last_name: string;
  photo_url?: string;
}

/** Shape consumed by the portal `Message` interface (lib/api/messages.ts). */
export interface InboxMessageDto {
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
  created_at: string;
  sender?: InboxUserDto;
  recipient?: InboxUserDto;
}

/** Shape consumed by the portal `MessageDelivery` interface. */
export interface DeliveryStatusDto {
  id: string;
  message_id: string;
  recipient_id: string;
  channel_type: string;
  /**
   * BP-COMMS-READ-ACK-001: `sent` is an accepted, unread row; `read` is an
   * authenticated recipient read acknowledgement. Read time is not delivery
   * evidence, so `delivered_at` stays null until a provider or push-wake record
   * exists (none is stored for in-app messages today).
   */
  status: 'pending' | 'sent' | 'delivered' | 'read' | 'failed' | 'bounced';
  sent_at: string | null;
  delivered_at: string | null;
  read_at: string | null;
  error_message: string | null;
}

export interface MessageRow {
  id: string;
  tenant_id: string;
  sender_id: string;
  subject: string;
  body: string;
  parent_message_id: string | null;
  created_at: Date;
  users: UserRef;
  message_recipients: {
    recipient_id: string;
    read_at: Date | null;
    archived_at: Date | null;
    users: UserRef;
  }[];
}

function toUser(u: NonNullable<UserRef>): InboxUserDto {
  return {
    id: u.id,
    first_name: u.first_name,
    last_name: u.last_name,
    ...(u.avatar_url ? { photo_url: u.avatar_url } : {}),
  };
}

/** Map a message row into the portal `Message` shape from the caller's view. */
export function toInboxMessage(m: MessageRow, userId: string): InboxMessageDto {
  const isSender = m.sender_id === userId;
  const ownRow = m.message_recipients.find((r) => r.recipient_id === userId);
  const shownRow = isSender ? m.message_recipients[0] : ownRow;
  return {
    id: m.id,
    tenant_id: m.tenant_id,
    sender_id: m.sender_id,
    recipient_id: shownRow?.recipient_id ?? '',
    subject: m.subject,
    content: m.body,
    is_read: isSender ? true : ownRow?.read_at != null,
    ...(ownRow?.read_at ? { read_at: ownRow.read_at.toISOString() } : {}),
    is_archived: ownRow?.archived_at != null,
    ...(m.parent_message_id ? { parent_message_id: m.parent_message_id } : {}),
    created_at: m.created_at.toISOString(),
    ...(m.users ? { sender: toUser(m.users) } : {}),
    ...(shownRow?.users ? { recipient: toUser(shownRow.users) } : {}),
  };
}
