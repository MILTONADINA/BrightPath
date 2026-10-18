/**
 * Conversation response mappers
 *
 * The portal's parent-teacher messaging UI is typed against the legacy
 * snake_case shapes (ParentTeacherConversation / PTConversationMessage). The
 * canonical backend routes it now calls return the generic camelCase DTOs
 * (ConversationResponseDto / MessageResponseDto). These adapters translate the
 * generic responses into the shapes the UI actually reads, so the conversation
 * detail + message thread render correctly instead of silently showing blanks.
 */

import type { ParentTeacherConversation, PTConversationMessage } from './conversations';

/** Shape of MessageResponseDto as returned by the backend (camelCase). */
export interface BackendMessageResponse {
  id: string;
  conversationId: string;
  sender: { id: string; displayName?: string };
  content: string;
  contentType?: string;
  attachmentUrl?: string | null;
  isEdited?: boolean;
  createdAt: string;
  updatedAt?: string;
}

/** Shape of ConversationResponseDto as returned by the backend (camelCase). */
export interface BackendConversationResponse {
  id: string;
  type: string;
  title?: string | null;
  participants?: { userId: string; displayName?: string; role: string }[];
  lastMessage?: BackendMessageResponse | null;
  lastMessageAt?: string | null;
  unreadCount?: number;
  createdAt: string;
}

/**
 * Map a generic MessageResponseDto into the PTConversationMessage the thread
 * UI reads (`id`, `sender_id`, `message`, `created_at`). Fields with no source
 * in the generic DTO degrade to sane defaults:
 *  - `tenant_id` → '' (token-derived server-side; never read by the UI)
 *  - `is_read`   → false (the generic message DTO carries no per-user receipt)
 *  - `attachments` → derived from the single `attachmentUrl`, else []
 */
export function mapMessageResponse(m: BackendMessageResponse): PTConversationMessage {
  return {
    id: m.id,
    tenant_id: '',
    conversation_id: m.conversationId,
    sender_id: m.sender?.id ?? '',
    message: m.content ?? '',
    attachments: m.attachmentUrl
      ? [{ name: '', url: m.attachmentUrl, type: m.contentType ?? '' }]
      : [],
    is_read: false,
    created_at: m.createdAt,
    sender: m.sender?.id
      ? {
          id: m.sender.id,
          first_name: m.sender.displayName ?? '',
          last_name: '',
          role: '',
        }
      : undefined,
  };
}

/**
 * Map a generic ConversationResponseDto into the ParentTeacherConversation the
 * detail UI reads. The generic conversation has no parent/teacher/student/
 * subject decomposition or status, so those degrade gracefully:
 *  - `subject_line` ← `title`
 *  - `status` → 'open' (generic conversations have no PT lifecycle state)
 *  - parent/teacher/student/subject identity → omitted (not in the DTO)
 */
export function mapConversationResponse(
  c: BackendConversationResponse,
  currentUserId?: string
): ParentTeacherConversation {
  const counterpart =
    c.participants?.find((p) => p.userId !== currentUserId) ?? c.participants?.[0];
  return {
    id: c.id,
    tenant_id: '',
    parent_id: '',
    teacher_id: '',
    subject_line: c.title ?? undefined,
    status: 'open',
    last_message_at: c.lastMessageAt ?? c.createdAt,
    created_at: c.createdAt,
    unread_count: c.unreadCount ?? 0,
    counterpart: counterpart
      ? { id: counterpart.userId, display_name: counterpart.displayName ?? '' }
      : undefined,
    last_message: c.lastMessage ? mapMessageResponse(c.lastMessage) : undefined,
  };
}
