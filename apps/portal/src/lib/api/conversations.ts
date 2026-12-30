/**
 * Conversations API Service
 *
 * Handles direct messaging and conversations.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 */

import { backendApi } from './backendApi';
import { mapConversationResponse, type BackendConversationResponse } from './conversationMappers';
import type { ParentTeacherConversation, PTConversationMessage } from './conversationTypes';
import {
  fetchBackendConversationPage,
  fetchConversationMessagePage,
  fetchParentTeacherConversationPage,
} from './conversation-pages';

export {
  fetchConversationMessagePage,
  fetchParentTeacherConversationPage,
} from './conversation-pages';

export type {
  Conversation,
  ConversationParticipant,
  ConversationMessage,
  ParentTeacherConversation,
  PTConversationMessage,
} from './conversationTypes';

// ============================================
// Fetch Functions
// ============================================

export async function fetchConversations(_userId?: string) {
  return (await fetchBackendConversationPage()).data;
}

export async function fetchConversation(id: string) {
  // Realigned to the canonical single-conversation route on the messages module.
  const { data } = await backendApi.get(`/messages/conversations/${id}`);
  return data;
}

export async function fetchMessages(conversationId: string, limit = 50, before?: string) {
  return (await fetchConversationMessagePage(conversationId, before, limit)).data;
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
    /** A confirmed file-lifecycle upload (feature 15). The server refuses a URL here. */
    attachment_file_id?: string;
    clientMessageId?: string;
  },
  _senderId?: string
) {
  const { data } = await backendApi.post(`/conversations/${input.conversation_id}/messages`, {
    ...input,
    clientMessageId: input.clientMessageId ?? crypto.randomUUID(),
  });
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

export async function addParticipants(conversationId: string, userIds: string[]): Promise<void> {
  await backendApi.post(`/conversations/${conversationId}/participants`, { userIds });
}

export async function removeParticipant(conversationId: string, userId: string): Promise<void> {
  await backendApi.delete(`/conversations/${conversationId}/participants/${userId}`);
}

export async function getUnreadCount(_userId?: string): Promise<number> {
  const { data } = await backendApi.get<{ count: number }>('/messages/conversations/unread-count');
  return Number(data.count) || 0;
}

// ============================================
// Parent-Teacher Conversations
// ============================================

export async function fetchParentTeacherConversations(
  _tenantId: string,
  _userId: string,
  status?: 'open' | 'closed' | 'archived'
): Promise<ParentTeacherConversation[]> {
  // Creation persists generic conversations, so reload from the matching
  // tenant- and participant-scoped list instead of the legacy PT endpoint,
  // whose service intentionally returns an empty array.
  return (await fetchParentTeacherConversationPage(_userId, status)).data;
}

export async function fetchPTConversation(
  conversationId: string,
  currentUserId?: string
): Promise<ParentTeacherConversation> {
  // Canonical single-conversation route (parent-teacher/:id was never routed →
  // 404). Adapt the generic camelCase DTO to the shape the detail UI reads.
  const { data } = await backendApi.get<BackendConversationResponse>(
    `/messages/conversations/${conversationId}`
  );
  return mapConversationResponse(data, currentUserId);
}

export async function fetchPTConversationMessages(
  conversationId: string
): Promise<PTConversationMessage[]> {
  // Generic conversation-messages route (parent-teacher variant was never
  // routed → 404). Adapt each MessageResponseDto to the PTConversationMessage
  // shape the thread reads (sender_id / message / created_at).
  const page = await fetchConversationMessagePage(conversationId);
  return [...page.data].reverse();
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
  const { data } = await backendApi.post<ParentTeacherConversation>('/conversations', {
    type: 'direct',
    name: subjectLine,
    participant_ids: [teacherId],
  });
  return data;
}

/** What a sender attaches: the id of a confirmed upload, never a URL. */
export type OutgoingAttachment = { name: string; fileId: string; type: string };

export async function sendPTMessage(
  _tenantId: string,
  conversationId: string,
  _senderId: string,
  message: string,
  attachments: OutgoingAttachment[] = [],
  clientMessageId: string = crypto.randomUUID()
): Promise<PTConversationMessage> {
  // Generic POST /conversations/:id/messages (SendConversationMessageDto) — the
  // parent-teacher message route was never routed. The DTO carries a single
  // optional attachment_file_id (a confirmed file-lifecycle upload; the server
  // refuses a client-supplied URL), so forward the first attachment's file id.
  const { data } = await backendApi.post<PTConversationMessage>(
    `/conversations/${conversationId}/messages`,
    {
      conversation_id: conversationId,
      content: message,
      clientMessageId,
      ...(attachments[0]?.fileId ? { attachment_file_id: attachments[0].fileId } : {}),
    }
  );
  return data;
}

export async function startPTConversation(
  tenantId: string,
  senderId: string,
  teacherId: string,
  initialMessage: string,
  clientMessageId: string,
  studentId?: string,
  subjectId?: string,
  subjectLine?: string,
): Promise<ParentTeacherConversation> {
  const conversation = await createPTConversation(
    tenantId,
    senderId,
    teacherId,
    studentId,
    subjectId,
    subjectLine,
  );
  await sendPTMessage(
    tenantId,
    conversation.id,
    senderId,
    initialMessage,
    [],
    clientMessageId,
  );
  return conversation;
}

export async function markPTMessagesRead(conversationId: string, _userId?: string): Promise<void> {
  await backendApi.post(`/conversations/${conversationId}/read`);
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
  _userId: string
): Promise<number> {
  // INV-CONTRACT-004: the endpoint derives the caller from the JWT and accepts
  // no role query parameter; forwarding a locally inferred role was dead data.
  const { data } = await backendApi.get<{ count: number }>('/messages/conversations/unread-count');
  return Number(data.count) || 0;
}
