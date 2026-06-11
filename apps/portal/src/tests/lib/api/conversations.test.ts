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
  markPTMessagesRead,
  closePTConversation,
  fetchAvailableTeachersForParent,
  fetchPTUnreadMessageCount,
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
    mockGet.mockResolvedValue({ data: [{ id: 'conv1', type: 'direct' }] });
    const result = await fetchConversations();
    expect(mockGet).toHaveBeenCalledWith('/messages/conversations');
    expect(result).toHaveLength(1);
  });

  it('fetchConversation calls GET /messages/conversations/:id', async () => {
    mockGet.mockResolvedValue({ data: { id: 'conv1', type: 'group', name: 'Staff Chat' } });
    const result = await fetchConversation('conv1');
    expect(mockGet).toHaveBeenCalledWith('/messages/conversations/conv1');
    expect(result.name).toBe('Staff Chat');
  });

  it('fetchMessages calls GET /conversations/:id/messages with params', async () => {
    mockGet.mockResolvedValue({ data: [{ id: 'msg1', content: 'Hello' }] });
    const result = await fetchMessages('conv1', 25, 'msg0');
    expect(mockGet).toHaveBeenCalledWith('/conversations/conv1/messages', {
      params: { limit: 25, before: 'msg0' },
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

  it('getUnreadCount calls GET /conversations/unread-count', async () => {
    mockGet.mockResolvedValue({ data: { count: 7 } });
    const result = await getUnreadCount();
    expect(mockGet).toHaveBeenCalledWith('/conversations/unread-count');
    expect(result).toBe(7);
  });

  // ---- Parent-Teacher Conversations ----

  it('fetchParentTeacherConversations calls GET /conversations/parent-teacher', async () => {
    mockGet.mockResolvedValue({
      data: [{ id: 'pt1', parent_id: 'p1', teacher_id: 'teacher1', status: 'open' }],
    });
    const result = await fetchParentTeacherConversations('t1', 'p1', true, 'open');
    expect(mockGet).toHaveBeenCalledWith('/conversations/parent-teacher', {
      params: { isParent: true, status: 'open' },
    });
    expect(result).toHaveLength(1);
  });

  it('fetchPTConversation calls GET /conversations/parent-teacher/:id', async () => {
    mockGet.mockResolvedValue({ data: { id: 'pt1', status: 'open' } });
    const result = await fetchPTConversation('pt1');
    expect(mockGet).toHaveBeenCalledWith('/conversations/parent-teacher/pt1');
    expect(result.id).toBe('pt1');
  });

  it('fetchPTConversationMessages calls GET /conversations/parent-teacher/:id/messages', async () => {
    mockGet.mockResolvedValue({ data: [{ id: 'ptm1', message: 'Hello teacher' }] });
    const result = await fetchPTConversationMessages('pt1');
    expect(mockGet).toHaveBeenCalledWith('/conversations/parent-teacher/pt1/messages');
    expect(result).toHaveLength(1);
  });

  it('createPTConversation calls POST /conversations/parent-teacher', async () => {
    mockPost.mockResolvedValue({ data: { id: 'pt2', parent_id: 'p1', teacher_id: 'teacher1' } });
    const result = await createPTConversation('t1', 'p1', 'teacher1', 's1', 'subj1', 'Question about grades');
    expect(mockPost).toHaveBeenCalledWith(
      '/conversations/parent-teacher',
      expect.objectContaining({ parentId: 'p1', teacherId: 'teacher1' })
    );
    expect(result.id).toBe('pt2');
  });

  it('sendPTMessage calls POST /conversations/parent-teacher/:id/messages', async () => {
    mockPost.mockResolvedValue({ data: { id: 'ptm2', message: 'Thank you' } });
    const result = await sendPTMessage('t1', 'pt1', 'p1', 'Thank you');
    expect(mockPost).toHaveBeenCalledWith(
      '/conversations/parent-teacher/pt1/messages',
      expect.objectContaining({ message: 'Thank you', attachments: [] })
    );
    expect(result.id).toBe('ptm2');
  });

  it('markPTMessagesRead calls POST /conversations/parent-teacher/:id/read', async () => {
    mockPost.mockResolvedValue({});
    await markPTMessagesRead('pt1');
    expect(mockPost).toHaveBeenCalledWith('/conversations/parent-teacher/pt1/read');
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

  it('fetchPTUnreadMessageCount calls GET with isParent param', async () => {
    mockGet.mockResolvedValue({ data: { count: 3 } });
    const result = await fetchPTUnreadMessageCount('t1', 'p1', true);
    expect(mockGet).toHaveBeenCalledWith(
      '/conversations/parent-teacher/unread-count',
      { params: { isParent: true } }
    );
    expect(result).toBe(3);
  });
});
