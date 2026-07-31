/**
 * Conversations API Service
 *
 * Handles direct messaging and conversations.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 */

import { backendApi } from './backendApi';
import {
  mapConversationResponse,
  mapMessageResponse,
  type BackendConversationResponse,
  type BackendMessageResponse,
} from './conversationMappers';

// ============================================
// Types
// ============================================

export interface Conversation {
  id: string;
  tenant_id: string;
  type: 'direct' | 'group';
  name?: string;
  created_by: string;
  created_at: string;
  updated_at: string;
  last_message_at?: string;
}

export interface ConversationParticipant {
  id: string;
  conversation_id: string;
  user_id: string;
  joined_at: string;
  is_admin: boolean;
  muted_until?: string;
  last_read_at?: string;
}

export interface ConversationMessage {
  id: string;
  conversation_id: string;
  sender_id: string;
  content: string;
  message_type: 'text' | 'file' | 'image';
  attachment_url?: string;
  is_edited: boolean;
  created_at: string;
  updated_at: string;
}

// ============================================
// Fetch Functions
// ============================================

export async function fetchConversations(_userId?: string) {
  const { data } = await backendApi.get('/messages/conversations');
  return data;
}

export async function fetchConversation(id: string) {
  // Realigned to the canonical single-conversation route on the messages module.
  const { data } = await backendApi.get(`/messages/conversations/${id}`);
  return data;
}

export async function fetchMessages(conversationId: string, limit = 50, before?: string) {
  const { data } = await backendApi.get(`/conversations/${conversationId}/messages`, {
    params: { limit, before },
  });
  return data;
}

// ============================================
// Mutation Functions
// ============================================

export async function createConversation(
  input: {
    type: 'direct' | 'group';
    name?: string;
    participant_ids: string[];
  },
  _createdBy?: string,
  _tenantId?: string
) {
  const { data } = await backendApi.post('/conversations', input);
  return data;
}

export async function sendMessage(
  input: {
    conversation_id: string;
    content: string;
    message_type?: 'text' | 'file' | 'image';
    attachment_url?: string;
  },
  _senderId?: string
) {
  const { data } = await backendApi.post(
    `/conversations/${input.conversation_id}/messages`,
    input
  );
  return data;
}

export async function markAsRead(conversationId: string, _userId?: string): Promise<void> {
  await backendApi.post(`/conversations/${conversationId}/read`);
}

export async function deleteMessage(messageId: string): Promise<void> {
  await backendApi.delete(`/conversations/messages/${messageId}`);
}

export async function editMessage(messageId: string, content: string) {
  const { data } = await backendApi.patch(`/conversations/messages/${messageId}`, {
    content,
  });
  return data;
}

export async function addParticipants(
  conversationId: string,
  userIds: string[]
): Promise<void> {
  await backendApi.post(`/conversations/${conversationId}/participants`, { userIds });
}

export async function removeParticipant(
  conversationId: string,
  userId: string
): Promise<void> {
  await backendApi.delete(`/conversations/${conversationId}/participants/${userId}`);
}

export async function getUnreadCount(_userId?: string): Promise<number> {
  const { data } = await backendApi.get<{ count: number }>('/conversations/parent-teacher/unread-count');
  return data.count;
}

// ============================================
// Parent-Teacher Conversations
// ============================================

export interface ParentTeacherConversation {
  id: string;
  tenant_id: string;
  parent_id: string;
  teacher_id: string;
  student_id?: string;
  subject_id?: string;
  subject_line?: string;
  status: 'open' | 'closed' | 'archived';
  last_message_at: string;
  created_at: string;
  parent?: { id: string; first_name: string; last_name: string };
  teacher?: { id: string; first_name: string; last_name: string };
  student?: { id: string; first_name: string; last_name: string };
  subject?: { id: string; name: string };
  unread_count?: number;
  last_message?: PTConversationMessage;
}

export interface PTConversationMessage {
  id: string;
  tenant_id: string;
  conversation_id: string;
  sender_id: string;
  message: string;
  attachments: { name: string; url: string; type: string }[];
  is_read: boolean;
  read_at?: string;
  created_at: string;
  sender?: { id: string; first_name: string; last_name: string; role: string };
}

export async function fetchParentTeacherConversations(
  _tenantId: string,
  _userId: string,
  _isParent: boolean,
  status?: 'open' | 'closed' | 'archived'
): Promise<ParentTeacherConversation[]> {
  // Creation persists generic conversations, so reload from the matching
  // tenant- and participant-scoped list instead of the legacy PT endpoint,
  // whose service intentionally returns an empty array.
  const { data } = await backendApi.get<
    BackendConversationResponse[] | { data?: BackendConversationResponse[] }
  >('/messages/conversations');
  const rows = Array.isArray(data)
    ? data
    : ((data as { data?: BackendConversationResponse[] } | null)?.data ?? []);
  const conversations = rows.map(mapConversationResponse);
  return status
    ? conversations.filter((conversation) => conversation.status === status)
    : conversations;
}

export async function fetchPTConversation(
  conversationId: string
): Promise<ParentTeacherConversation> {
  // Canonical single-conversation route (parent-teacher/:id was never routed →
  // 404). Adapt the generic camelCase DTO to the shape the detail UI reads.
  const { data } = await backendApi.get<BackendConversationResponse>(
    `/messages/conversations/${conversationId}`
  );
  return mapConversationResponse(data);
}

export async function fetchPTConversationMessages(
  conversationId: string
): Promise<PTConversationMessage[]> {
  // Generic conversation-messages route (parent-teacher variant was never
  // routed → 404). Adapt each MessageResponseDto to the PTConversationMessage
  // shape the thread reads (sender_id / message / created_at).
  const { data } = await backendApi.get<BackendMessageResponse[]>(
    `/conversations/${conversationId}/messages`
  );
  return (Array.isArray(data) ? data : []).map(mapMessageResponse);
}

export async function createPTConversation(
  _tenantId: string,
  parentId: string,
  teacherId: string,
  studentId?: string,
  subjectId?: string,
  subjectLine?: string
): Promise<ParentTeacherConversation> {
  // Generic POST /conversations (CreateConversationDto) — the parent-teacher
  // create route was never routed. A PT thread is a direct conversation between
  // the caller (auto-added server-side) and the teacher; parentId/studentId/
  // subjectId are derived server-side, subjectLine becomes the conversation name.
  void parentId;
  void studentId;
  void subjectId;
  const { data } = await backendApi.post<ParentTeacherConversation>(
    '/conversations',
    {
      type: 'direct',
      name: subjectLine,
      participant_ids: [teacherId],
    }
  );
  return data;
}

export async function sendPTMessage(
  _tenantId: string,
  conversationId: string,
  _senderId: string,
  message: string,
  attachments: { name: string; url: string; type: string }[] = []
): Promise<PTConversationMessage> {
  // Generic POST /conversations/:id/messages (SendConversationMessageDto) — the
  // parent-teacher message route was never routed. The DTO carries a single
  // optional attachment_url, so forward the first attachment's URL when present.
  const { data } = await backendApi.post<PTConversationMessage>(
    `/conversations/${conversationId}/messages`,
    {
      conversation_id: conversationId,
      content: message,
      ...(attachments[0]?.url ? { attachment_url: attachments[0].url } : {}),
    }
  );
  return data;
}

export async function markPTMessagesRead(
  conversationId: string,
  _userId?: string
): Promise<void> {
  await backendApi.post(`/conversations/parent-teacher/${conversationId}/read`);
}

export async function closePTConversation(conversationId: string): Promise<void> {
  await backendApi.post(`/conversations/parent-teacher/${conversationId}/close`);
}

export async function fetchAvailableTeachersForParent(_tenantId?: string) {
  const { data } = await backendApi.get('/conversations/available-teachers');
  return data;
}

export async function fetchPTUnreadMessageCount(
  _tenantId: string,
  _userId: string,
  isParent: boolean
): Promise<number> {
  // NOTE: GET /conversations/parent-teacher/unread-count does not exist yet.
  // Degrade gracefully to 0 instead of throwing.
  try {
    const { data } = await backendApi.get<{ count: number }>(
      '/conversations/parent-teacher/unread-count',
      { params: { isParent } }
    );
    return Number(data?.count) || 0;
  } catch {
    return 0;
  }
}
