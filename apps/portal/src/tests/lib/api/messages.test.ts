/**
 * Tests for lib/api/messages.ts
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';

const mockGet = vi.fn();
const mockPost = vi.fn();
const mockDelete = vi.fn();

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
    delete: (...args: unknown[]) => mockDelete(...args),
  },
}));

import {
  fetchMessages,
  fetchMessageById,
  fetchMessageThread,
  sendMessage,
  markAsRead,
  markAsUnread,
  archiveMessage,
  deleteMessage,
  getUnreadCount,
  searchMessages,
  fetchMessageChannels,
  fetchMessageOptIns,
  updateMessageOptIn,
  fetchMessageDeliveryStatus,
} from '@/lib/api/messages';

describe('api/messages', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGet.mockResolvedValue({ data: [] });
    mockPost.mockResolvedValue({ data: {} });
    mockDelete.mockResolvedValue({ data: {} });
  });

  // ---- fetchMessages ----

  // R36-04: fetchMessages lists from the real GET /communication/messages
  // (paginated { data, meta }); the old /messages handler required conversationId
  // and 400'd, leaving the parent inbox permanently empty.

  it('fetchMessages preserves the inbox page and pagination metadata', async () => {
    const meta = { total: 30, page: 2, limit: 10, hasMore: true };
    mockGet.mockResolvedValue({ data: { data: [{ id: 'm1' }], meta } });
    const result = await fetchMessages('user1', 'inbox', 2, 10);
    expect(mockGet).toHaveBeenCalledWith('/communication/messages', {
      params: { folder: 'inbox', page: 2, limit: 10 },
    });
    expect(result).toEqual({ data: [{ id: 'm1' }], meta });
  });

  it('fetchMessages sends an explicit sent folder', async () => {
    mockGet.mockResolvedValue({
      data: { data: [], meta: { total: 0, page: 1, limit: 25, hasMore: false } },
    });
    await fetchMessages('user1', 'sent');
    expect(mockGet).toHaveBeenCalledWith('/communication/messages', {
      params: { folder: 'sent', page: 1, limit: 25 },
    });
  });

  it('fetchMessages sends an explicit archived folder', async () => {
    mockGet.mockResolvedValue({
      data: {
        data: [{ id: 'm2' }, { id: 'm3' }],
        meta: { total: 2, page: 1, limit: 25, hasMore: false },
      },
    });
    const result = await fetchMessages('user1', 'archived');
    expect(mockGet).toHaveBeenCalledWith('/communication/messages', {
      params: { folder: 'archived', page: 1, limit: 25 },
    });
    expect(result.data).toHaveLength(2);
    expect(result.meta.hasMore).toBe(false);
  });

  it('fetchMessages sends a trimmed mailbox search with the page request', async () => {
    mockGet.mockResolvedValue({
      data: { data: [], meta: { total: 0, page: 3, limit: 20, hasMore: false } },
    });

    await fetchMessages('user1', 'inbox', 3, 20, '  attendance  ');

    expect(mockGet).toHaveBeenCalledWith('/communication/messages', {
      params: {
        folder: 'inbox',
        page: 3,
        limit: 20,
        search: 'attendance',
      },
    });
  });

  // ---- fetchMessageById ----

  it('fetchMessageById calls GET /communication/messages/:id', async () => {
    mockGet.mockResolvedValue({
      data: { id: 'msg1', subject: 'Hello', content: 'World', is_read: false },
    });
    const result = await fetchMessageById('msg1');
    expect(mockGet).toHaveBeenCalledWith('/communication/messages/msg1');
    expect(result.id).toBe('msg1');
    expect(result.subject).toBe('Hello');
  });

  // ---- fetchMessageThread ----

  it('fetchMessageThread calls GET /communication/messages/:id/thread and flattens root + replies', async () => {
    mockGet.mockResolvedValue({
      data: {
        root: { id: 'root1' },
        replies: [{ id: 'reply1' }, { id: 'reply2' }],
        totalReplies: 2,
      },
    });
    const result = await fetchMessageThread('parent1');
    expect(mockGet).toHaveBeenCalledWith('/communication/messages/parent1/thread');
    expect(result).toHaveLength(3);
    expect(result[0].id).toBe('root1');
    expect(result[2].id).toBe('reply2');
  });

  it('fetchMessageThread tolerates an empty thread payload', async () => {
    mockGet.mockResolvedValue({ data: {} });
    const result = await fetchMessageThread('parent1');
    expect(result).toEqual([]);
  });

  // ---- sendMessage ----

  // R36-04: sendMessage posts to the real POST /communication/messages
  // (CommCreateMessageDto: recipient_id/subject/body), mapping the
  // composer's recipients[]+body payload. The old /messages handler required
  // conversationId/content/clientMessageId and 400'd on every parent send.

  it('sendMessage posts to /communication/messages mapping the composer recipients[]+body shape', async () => {
    mockPost.mockResolvedValue({ data: { id: 'new-msg', subject: 'Test' } });
    const result = await sendMessage({
      subject: 'Test',
      body: 'Hello there',
      recipients: ['r1'],
    });
    expect(mockPost).toHaveBeenCalledTimes(1);
    expect(mockPost).toHaveBeenCalledWith('/communication/messages', {
      recipient_id: 'r1',
      subject: 'Test',
      body: 'Hello there',
    });
    expect(result.id).toBe('new-msg');
  });

  it('sendMessage sends one message per recipient and maps content to body', async () => {
    mockPost.mockResolvedValue({ data: { id: 'x' } });
    await sendMessage({
      subject: 'Multi',
      content: 'Body via content',
      recipient_ids: ['a', 'b'],
    });
    expect(mockPost).toHaveBeenCalledTimes(2);
    expect(mockPost).toHaveBeenNthCalledWith(1, '/communication/messages', {
      recipient_id: 'a',
      subject: 'Multi',
      body: 'Body via content',
    });
    expect(mockPost).toHaveBeenNthCalledWith(2, '/communication/messages', {
      recipient_id: 'b',
      subject: 'Multi',
      body: 'Body via content',
    });
  });

  it('sendMessage accepts the legacy single recipient_id/content form', async () => {
    mockPost.mockResolvedValue({ data: { id: 'm10' } });
    await sendMessage({ recipient_id: 'r2', subject: 'Legacy', content: 'See file' });
    expect(mockPost).toHaveBeenCalledWith('/communication/messages', {
      recipient_id: 'r2',
      subject: 'Legacy',
      body: 'See file',
    });
  });

  it('sendMessage throws when no recipient is specified', async () => {
    await expect(sendMessage({ subject: 'No one', body: 'x', recipients: [] })).rejects.toThrow(
      /No recipient/
    );
    expect(mockPost).not.toHaveBeenCalled();
  });

  // ---- markAsRead / markAsUnread / archiveMessage ----

  it('markAsRead posts to /communication/messages/:id/read', async () => {
    await markAsRead('msg1');
    expect(mockPost).toHaveBeenCalledWith('/communication/messages/msg1/read');
  });

  it('markAsUnread posts to /communication/messages/:id/unread', async () => {
    await markAsUnread('msg1');
    expect(mockPost).toHaveBeenCalledWith('/communication/messages/msg1/unread');
  });

  it('archiveMessage posts to /communication/messages/:id/archive', async () => {
    await archiveMessage('msg2');
    expect(mockPost).toHaveBeenCalledWith('/communication/messages/msg2/archive');
  });

  // ---- deleteMessage ----

  it('deleteMessage calls DELETE /communication/messages/:id', async () => {
    await deleteMessage('msg3');
    expect(mockDelete).toHaveBeenCalledWith('/communication/messages/msg3');
  });

  // ---- getUnreadCount ----

  it('getUnreadCount returns count from /messages/unread-count', async () => {
    mockGet.mockResolvedValue({ data: { count: 7 } });
    const result = await getUnreadCount();
    expect(mockGet).toHaveBeenCalledWith('/messages/unread-count');
    expect(result).toBe(7);
  });

  // ---- searchMessages ----

  it('searchMessages calls GET /messages/search with query param', async () => {
    mockGet.mockResolvedValue({ data: [{ id: 'found1' }] });
    const result = await searchMessages('user1', 'budget report');
    expect(mockGet).toHaveBeenCalledWith('/messages/search', {
      params: { query: 'budget report' },
    });
    expect(result).toHaveLength(1);
  });

  // ---- fetchMessageChannels ----

  it('fetchMessageChannels calls GET /messages/channels', async () => {
    mockGet.mockResolvedValue({
      data: [{ id: 'ch1', channel_type: 'email', is_active: true }],
    });
    const result = await fetchMessageChannels();
    expect(mockGet).toHaveBeenCalledWith('/messages/channels');
    expect(result[0].channel_type).toBe('email');
  });

  it('fetchMessageChannels propagates failure instead of reporting no channels (INV-TRUTH-001)', async () => {
    const failure = new Error('database unavailable');
    mockGet.mockRejectedValue(failure);
    await expect(fetchMessageChannels()).rejects.toBe(failure);
  });

  // ---- fetchMessageOptIns ----

  it('fetchMessageOptIns calls GET /messages/opt-ins/:userId', async () => {
    mockGet.mockResolvedValue({
      data: [{ id: 'opt1', channel_type: 'sms', opted_in: true }],
    });
    const result = await fetchMessageOptIns('user1');
    expect(mockGet).toHaveBeenCalledWith('/messages/opt-ins/user1');
    expect(result[0].opted_in).toBe(true);
  });

  it('fetchMessageOptIns propagates failure instead of reporting no consent rows (INV-TRUTH-001)', async () => {
    const failure = new Error('database unavailable');
    mockGet.mockRejectedValue(failure);
    await expect(fetchMessageOptIns('user1')).rejects.toBe(failure);
  });

  // ---- updateMessageOptIn ----

  it('updateMessageOptIn POSTs consent to /messages/opt-ins/:userId', async () => {
    // The backend (MessagePrefsController -> MessageOptInsService.upsert) now
    // persists consent; the body must match UpdateOptInDto { channelType,
    // optedIn }, and tenant is resolved server-side from the JWT (not sent).
    mockPost.mockResolvedValue({ data: {} });
    await expect(
      updateMessageOptIn('user1', 'tenant1', 'whatsapp', false),
    ).resolves.toBeUndefined();
    expect(mockPost).toHaveBeenCalledWith('/messages/opt-ins/user1', {
      channelType: 'whatsapp',
      optedIn: false,
    });
  });

  // ---- fetchMessageDeliveryStatus ----

  it('fetchMessageDeliveryStatus calls GET /messages/:id/delivery-status', async () => {
    mockGet.mockResolvedValue({
      data: [{ id: 'd1', status: 'delivered', channel_type: 'email' }],
    });
    const result = await fetchMessageDeliveryStatus('msg1');
    expect(mockGet).toHaveBeenCalledWith('/messages/msg1/delivery-status');
    expect(result[0].status).toBe('delivered');
  });
});
