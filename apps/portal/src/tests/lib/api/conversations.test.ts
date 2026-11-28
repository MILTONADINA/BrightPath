/**
 * Tests for lib/api/conversations.ts
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';

const mockGet = vi.fn();
const mockPost = vi.fn();
const mockPatch = vi.fn();
const mockDelete = vi.fn();

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
    patch: (...args: unknown[]) => mockPatch(...args),
    delete: (...args: unknown[]) => mockDelete(...args),
  },
}));

import {
  fetchConversations,
  fetchConversation,
  fetchMessages,
  createConversation,
  sendMessage,
  markAsRead,
  deleteMessage,
  editMessage,
  addParticipants,
  removeParticipant,
  getUnreadCount,
  fetchParentTeacherConversations,
  fetchPTConversation,
  fetchPTConversationMessages,
  createPTConversation,
  sendPTMessage,
  startPTConversation,
  markPTMessagesRead,
  closePTConversation,
  fetchAvailableTeachersForParent,
  fetchPTUnreadMessageCount,
  fetchParentTeacherConversationPage,
  fetchConversationMessagePage,
} from '@/lib/api/conversations';

describe('api/conversations', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGet.mockResolvedValue({ data: [] });
    mockPost.mockResolvedValue({ data: {} });
    mockPatch.mockResolvedValue({ data: {} });
    mockDelete.mockResolvedValue({});
  });

  // ---- Fetch Conversations ----

  it('fetchConversations calls GET /messages/conversations', async () => {
    mockGet.mockResolvedValue({
      data: [{ id: 'conv1', type: 'direct' }],
      meta: { total: 1, limit: 50, hasMore: false, nextCursor: null },
    });
    const result = await fetchConversations();
    expect(mockGet).toHaveBeenCalledWith('/messages/conversations', {
      params: { limit: 50 },
    });
    expect(result).toHaveLength(1);
  });

  it('fetchConversation calls GET /messages/conversations/:id', async () => {
    mockGet.mockResolvedValue({ data: { id: 'conv1', type: 'group', name: 'Staff Chat' } });
    const result = await fetchConversation('conv1');
    expect(mockGet).toHaveBeenCalledWith('/messages/conversations/conv1');
    expect(result.name).toBe('Staff Chat');
  });

  it('fetchMessages calls the canonical paginated /messages route', async () => {
    mockGet.mockResolvedValue({
      data: {
        data: [
          {
            id: 'msg1',
            conversationId: 'conv1',
            sender: { id: 'u1' },
            content: 'Hello',
            createdAt: '2026-01-01T00:00:00Z',
          },
        ],
        hasMore: false,
        nextCursor: null,
      },
    });
    const result = await fetchMessages('conv1', 25, 'msg0');
    expect(mockGet).toHaveBeenCalledWith('/messages', {
      params: { conversationId: 'conv1', limit: 25, after: 'msg0' },
    });
    expect(result).toHaveLength(1);
  });

  // ---- Mutations ----

  it('createConversation calls POST /conversations', async () => {
    mockPost.mockResolvedValue({ data: { id: 'conv2', type: 'direct' } });
    const result = await createConversation({
      type: 'direct',
      participant_ids: ['u1', 'u2'],
    });
    expect(mockPost).toHaveBeenCalledWith(
      '/conversations',
      expect.objectContaining({ type: 'direct', participant_ids: ['u1', 'u2'] })
    );
    expect(result.id).toBe('conv2');
  });

  it('sendMessage calls POST /conversations/:id/messages', async () => {
    mockPost.mockResolvedValue({ data: { id: 'msg2', content: 'Hi there' } });
    const result = await sendMessage({
      conversation_id: 'conv1',
      content: 'Hi there',
      message_type: 'text',
    });
    expect(mockPost).toHaveBeenCalledWith(
      '/conversations/conv1/messages',
      expect.objectContaining({ content: 'Hi there' })
    );
    expect(result.id).toBe('msg2');
  });

  it('markAsRead calls POST /conversations/:id/read', async () => {
    mockPost.mockResolvedValue({});
    await markAsRead('conv1');
    expect(mockPost).toHaveBeenCalledWith('/conversations/conv1/read');
  });

  it('deleteMessage calls DELETE /conversations/messages/:id', async () => {
    await deleteMessage('msg1');
    expect(mockDelete).toHaveBeenCalledWith('/conversations/messages/msg1');
  });

  it('editMessage calls PATCH /conversations/messages/:id', async () => {
    mockPatch.mockResolvedValue({ data: { id: 'msg1', content: 'Edited' } });
    const result = await editMessage('msg1', 'Edited');
    expect(mockPatch).toHaveBeenCalledWith('/conversations/messages/msg1', {
      content: 'Edited',
    });
    expect(result.content).toBe('Edited');
  });

  it('addParticipants calls POST /conversations/:id/participants', async () => {
    mockPost.mockResolvedValue({});
    await addParticipants('conv1', ['u3', 'u4']);
    expect(mockPost).toHaveBeenCalledWith('/conversations/conv1/participants', {
      userIds: ['u3', 'u4'],
    });
  });

  it('removeParticipant calls DELETE /conversations/:id/participants/:userId', async () => {
    await removeParticipant('conv1', 'u3');
    expect(mockDelete).toHaveBeenCalledWith('/conversations/conv1/participants/u3');
  });

  it('getUnreadCount aggregates canonical conversation unread counts', async () => {
    mockGet.mockResolvedValue({ data: { count: 7 } });
    const result = await getUnreadCount();
    expect(mockGet).toHaveBeenCalledWith('/messages/conversations/unread-count');
    expect(result).toBe(7);
  });

  // ---- Parent-Teacher Conversations ----

  it('fetchParentTeacherConversations lists and maps persisted generic conversations', async () => {
    mockGet.mockResolvedValue({
      data: [
        {
          id: 'pt1',
          type: 'direct',
          title: 'Question about grades',
          participants: [
            {
              userId: 'p1',
              displayName: 'Parent One',
              role: 'member',
              joinedAt: '2026-04-11T09:00:00Z',
            },
            {
              userId: 'teacher1',
              displayName: 'Teacher One',
              role: 'member',
              joinedAt: '2026-04-11T09:00:00Z',
            },
          ],
          lastMessage: null,
          lastMessageAt: '2026-04-11T09:05:00Z',
          unreadCount: 1,
          createdAt: '2026-04-11T09:00:00Z',
        },
      ],
      meta: { total: 1, limit: 50, hasMore: false, nextCursor: null },
    });
    const result = await fetchParentTeacherConversations('t1', 'p1', 'open');
    expect(mockGet).toHaveBeenCalledWith('/messages/conversations', {
      params: { limit: 50 },
    });
    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({
      id: 'pt1',
      subject_line: 'Question about grades',
      status: 'open',
      unread_count: 1,
      counterpart: { id: 'teacher1', display_name: 'Teacher One' },
    });
  });

  it('keeps a conversation returned after the first cursor', async () => {
    const conversation = (id: string) => ({
      id,
      type: 'direct',
      title: id,
      participants: [],
      lastMessage: null,
      lastMessageAt: null,
      unreadCount: 0,
      createdAt: '2026-04-11T09:00:00Z',
    });
    mockGet
      .mockResolvedValueOnce({
        data: [conversation('conv-1')],
        meta: { total: 2, limit: 50, hasMore: true, nextCursor: 'conversation-page-2' },
      })
      .mockResolvedValueOnce({
        data: [conversation('conv-101')],
        meta: { total: 2, limit: 50, hasMore: false, nextCursor: null },
      });

    const first = await fetchParentTeacherConversationPage('u1');
    const second = await fetchParentTeacherConversationPage(
      'u1',
      undefined,
      first.meta.nextCursor ?? undefined
    );

    expect(second.data[0].id).toBe('conv-101');
    expect(mockGet).toHaveBeenNthCalledWith(2, '/messages/conversations', {
      params: { limit: 50, after: 'conversation-page-2' },
    });
  });

  // R-drift: fetchPTConversation must hit the REAL canonical single-conversation
  // route (GET /messages/conversations/:id). The parent-teacher/:id route was
  // never routed → 404. It must also adapt the generic camelCase
  // ConversationResponseDto into the snake_case shape the detail UI reads.
  it('fetchPTConversation calls GET /messages/conversations/:id and maps the response', async () => {
    mockGet.mockResolvedValue({
      data: {
        id: 'pt1',
        type: 'direct',
        title: 'Question about grades',
        participants: [
          {
            userId: 'u1',
            displayName: 'Current User',
            role: 'admin',
            joinedAt: '2026-04-11T09:00:00Z',
          },
          {
            userId: 'u2',
            displayName: 'Ms Smith',
            role: 'member',
            joinedAt: '2026-04-11T09:00:00Z',
          },
        ],
        lastMessage: {
          id: 'm9',
          conversationId: 'pt1',
          sender: { id: 'u2', displayName: 'Ms Smith' },
          content: 'See you Monday',
          createdAt: '2026-04-11T09:05:00Z',
        },
        lastMessageAt: '2026-04-11T09:05:00Z',
        unreadCount: 2,
        createdAt: '2026-04-11T09:00:00Z',
      },
    });
    const result = await fetchPTConversation('pt1', 'u1');
    expect(mockGet).toHaveBeenCalledWith('/messages/conversations/pt1');
    // It must NOT hit the non-existent parent-teacher detail route.
    expect(mockGet).not.toHaveBeenCalledWith('/conversations/parent-teacher/pt1');
    // Shape the ConversationList UI reads (subject_line, unread_count, status,
    // last_message.message, last_message_at) must be populated from the DTO.
    expect(result.id).toBe('pt1');
    expect(result.subject_line).toBe('Question about grades');
    expect(result.unread_count).toBe(2);
    expect(result.status).toBe('open');
    expect(result.last_message_at).toBe('2026-04-11T09:05:00Z');
    expect(result.last_message?.message).toBe('See you Monday');
    expect(result.last_message?.sender_id).toBe('u2');
    expect(result.counterpart).toEqual({ id: 'u2', display_name: 'Ms Smith' });
  });

  // R-drift: fetchPTConversationMessages must hit the REAL generic messages
  // route (GET /conversations/:id/messages). The parent-teacher variant was
  // never routed → 404. Each MessageResponseDto (camelCase) must be adapted to
  // the PTConversationMessage shape the MessageThread reads (sender_id,
  // message, created_at) — otherwise the thread renders blank/Invalid Date.
  it('fetchPTConversationMessages calls GET /conversations/:id/messages and maps each message', async () => {
    mockGet.mockResolvedValue({
      data: {
        data: [
          {
            id: 'ptm2',
            conversationId: 'pt1',
            sender: { id: 'u1' },
            content: 'See attached',
            attachmentUrl: 'https://files/a.pdf',
            contentType: 'file',
            createdAt: '2026-04-11T09:02:00Z',
          },
          {
            id: 'ptm1',
            conversationId: 'pt1',
            sender: { id: 'u2', displayName: 'Ms Smith' },
            content: 'Hello teacher',
            createdAt: '2026-04-11T09:00:00Z',
          },
        ],
        hasMore: false,
        nextCursor: null,
      },
    });
    const result = await fetchPTConversationMessages('pt1');
    expect(mockGet).toHaveBeenCalledWith('/messages', {
      params: { conversationId: 'pt1', limit: 50 },
    });
    // It must NOT hit the non-existent parent-teacher messages route.
    expect(mockGet).not.toHaveBeenCalledWith('/conversations/parent-teacher/pt1/messages');
    expect(result).toHaveLength(2);
    // Field-by-field mapping the thread UI depends on.
    expect(result[0].id).toBe('ptm1');
    expect(result[0].sender_id).toBe('u2');
    expect(result[0].message).toBe('Hello teacher');
    expect(result[0].created_at).toBe('2026-04-11T09:00:00Z');
    expect(result[0].conversation_id).toBe('pt1');
    // Single attachmentUrl is surfaced as a one-element attachments array.
    expect(result[1].attachments).toEqual([{ name: '', url: 'https://files/a.pdf', type: 'file' }]);
    // Field with no source in the generic DTO degrades, never crashes.
    expect(result[0].is_read).toBe(false);
  });

  it('fetchPTConversationMessages rejects a malformed page instead of inventing an empty thread', async () => {
    mockGet.mockResolvedValue({ data: null });
    await expect(fetchPTConversationMessages('pt1')).rejects.toThrow(
      'Conversation message page has an invalid shape'
    );
  });

  it('loads a 51st message through the server continuation cursor', async () => {
    mockGet
      .mockResolvedValueOnce({
        data: {
          data: [
            {
              id: 'msg-50',
              conversationId: 'pt1',
              sender: { id: 'u2' },
              content: 'Newest',
              createdAt: '2026-04-11T09:00:00Z',
            },
          ],
          hasMore: true,
          nextCursor: 'msg-50',
        },
      })
      .mockResolvedValueOnce({
        data: {
          data: [
            {
              id: 'msg-51',
              conversationId: 'pt1',
              sender: { id: 'u2' },
              content: 'Oldest',
              attachmentUrl: 'https://files/old.pdf',
              contentType: 'file',
              createdAt: '2026-04-10T09:00:00Z',
            },
          ],
          hasMore: false,
          nextCursor: null,
        },
      });

    const first = await fetchConversationMessagePage('pt1');
    const second = await fetchConversationMessagePage('pt1', first.nextCursor ?? undefined);

    expect(second.data[0]).toMatchObject({
      id: 'msg-51',
      attachments: [{ url: 'https://files/old.pdf', type: 'file' }],
    });
    expect(mockGet).toHaveBeenNthCalledWith(2, '/messages', {
      params: { conversationId: 'pt1', limit: 50, after: 'msg-50' },
    });
  });

  // R9-26-sib: createPTConversation must hit the REAL generic create route
  // (POST /conversations) with a CreateConversationDto body — the backend never
  // routed POST /conversations/parent-teacher, so the New-Message dialog never
  // persisted. Assert the repointed route + exact DTO shape.
  it('createPTConversation posts to the generic POST /conversations route', async () => {
    mockPost.mockResolvedValue({ data: { id: 'pt2', parent_id: 'p1', teacher_id: 'teacher1' } });
    const result = await createPTConversation(
      't1',
      'p1',
      'teacher1',
      's1',
      'subj1',
      'Question about grades'
    );
    expect(mockPost).toHaveBeenCalledWith('/conversations', {
      type: 'direct',
      name: 'Question about grades',
      participant_ids: ['teacher1'],
    });
    // It must NOT post to the non-existent parent-teacher create route.
    expect(mockPost).not.toHaveBeenCalledWith('/conversations/parent-teacher', expect.anything());
    expect(result.id).toBe('pt2');
  });

  // R9-27-sib: sendPTMessage must hit POST /conversations/:id/messages with a
  // SendConversationMessageDto body (conversation_id + content, not the
  // legacy {message, attachments[]} the backend rejected/404'd).
  it('sendPTMessage posts to the generic /conversations/:id/messages route', async () => {
    mockPost.mockResolvedValue({ data: { id: 'ptm2', message: 'Thank you' } });
    const result = await sendPTMessage('t1', 'pt1', 'p1', 'Thank you');
    expect(mockPost).toHaveBeenCalledWith('/conversations/pt1/messages', {
      conversation_id: 'pt1',
      content: 'Thank you',
      clientMessageId: expect.any(String),
    });
    expect(mockPost).not.toHaveBeenCalledWith(
      '/conversations/parent-teacher/pt1/messages',
      expect.anything()
    );
    expect(result.id).toBe('ptm2');
  });

  it('reuses the caller identity when retrying a conversation initial message', async () => {
    mockPost
      .mockResolvedValueOnce({ data: { id: 'pt-retry' } })
      .mockResolvedValueOnce({ data: { id: 'message-retry' } });

    await startPTConversation(
      't1',
      'parent-1',
      'teacher-1',
      'Please review this',
      'stable-initial-message-1',
      undefined,
      undefined,
      'Review',
    );

    expect(mockPost).toHaveBeenNthCalledWith(
      2,
      '/conversations/pt-retry/messages',
      {
        conversation_id: 'pt-retry',
        content: 'Please review this',
        clientMessageId: 'stable-initial-message-1',
      },
    );
  });

  it('sendPTMessage forwards the first attachment as attachment_file_id, never a URL (DTO shape)', async () => {
    mockPost.mockResolvedValue({ data: { id: 'ptm3' } });
    await sendPTMessage('t1', 'pt1', 'p1', 'See file', [
      { name: 'a.pdf', fileId: '7b9f1c2e-4d3a-4f6b-8a1e-2c5d7e9f0a1b', type: 'application/pdf' },
    ]);
    expect(mockPost).toHaveBeenCalledWith('/conversations/pt1/messages', {
      conversation_id: 'pt1',
      content: 'See file',
      clientMessageId: expect.any(String),
      attachment_file_id: '7b9f1c2e-4d3a-4f6b-8a1e-2c5d7e9f0a1b',
    });
    const lastCall = mockPost.mock.calls[mockPost.mock.calls.length - 1];
    expect(JSON.stringify(lastCall)).not.toContain('attachment_url');
  });

  it('markPTMessagesRead advances the canonical conversation watermark', async () => {
    mockPost.mockResolvedValue({});
    await markPTMessagesRead('pt1');
    expect(mockPost).toHaveBeenCalledWith('/conversations/pt1/read');
  });

  it('closePTConversation calls POST /conversations/parent-teacher/:id/close', async () => {
    mockPost.mockResolvedValue({});
    await closePTConversation('pt1');
    expect(mockPost).toHaveBeenCalledWith('/conversations/parent-teacher/pt1/close');
  });

  it('fetchAvailableTeachersForParent calls GET /conversations/available-teachers', async () => {
    mockGet.mockResolvedValue({ data: [{ id: 'teacher1', first_name: 'Mr', last_name: 'Smith' }] });
    const result = await fetchAvailableTeachersForParent('t1');
    expect(mockGet).toHaveBeenCalledWith('/conversations/available-teachers');
    expect(result).toHaveLength(1);
  });

  it('fetchPTUnreadMessageCount sums canonical per-thread counts', async () => {
    mockGet.mockResolvedValue({ data: { count: 3 } });
    const result = await fetchPTUnreadMessageCount('t1', 'p1');
    expect(mockGet).toHaveBeenCalledWith('/messages/conversations/unread-count');
    expect(result).toBe(3);
  });
});
