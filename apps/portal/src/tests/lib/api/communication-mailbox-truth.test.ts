/**
 * INV-TRUTH-004 — a capped mailbox page must not be read as the whole mailbox.
 * INV-CONTRACT-004 — the client must decode the `{ data, meta }` page the
 *                    announcements route actually sends.
 * INV-CONTRACT-009 — only filters CommAnnouncementsQueryDto declares may be sent.
 *
 * The inbox page renders these lists' lengths as the Inbox / Sent / Unread
 * totals, so "one page" and "the mailbox" are not interchangeable here.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}));

import { backendApi } from '@/lib/api/backendApi';
import {
  fetchInbox,
  fetchSentMessages,
  fetchAnnouncements,
} from '@/lib/api/communication/messaging';
import { MAILBOX_MAX_MESSAGES } from '@/lib/api/communication/mailbox-pages';

const mockGet = vi.mocked(backendApi.get);

function page(rows: unknown[], meta: Record<string, unknown>) {
  return { data: { data: rows, meta } };
}

function rowsFor(prefix: string, count: number, senderId: string) {
  return Array.from({ length: count }, (_, i) => ({
    id: `${prefix}${i}`,
    sender_id: senderId,
    content: 'body',
    is_read: false,
    created_at: '2026-08-01T00:00:00.000Z',
  }));
}

describe('mailbox completeness', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('follows meta.hasMore to exhaustion instead of counting one page', async () => {
    // 300 messages, 100 per page: the old code returned 50 and the page printed
    // "50" as the inbox total while meta said 300.
    mockGet
      .mockResolvedValueOnce(
        page(rowsFor('a', 100, 'other'), { total: 300, page: 1, limit: 100, hasMore: true }) as never,
      )
      .mockResolvedValueOnce(
        page(rowsFor('b', 100, 'other'), { total: 300, page: 2, limit: 100, hasMore: true }) as never,
      )
      .mockResolvedValueOnce(
        page(rowsFor('c', 100, 'other'), { total: 300, page: 3, limit: 100, hasMore: false }) as never,
      );

    const inbox = await fetchInbox('user1', 100);

    expect(inbox).toHaveLength(300);
    expect(mockGet).toHaveBeenCalledTimes(3);
    expect(mockGet).toHaveBeenNthCalledWith(2, '/communication/messages', {
      params: { folder: 'inbox', page: 2, limit: 100 },
    });
  });

  it('asks the server for the sent folder rather than filtering an inbox page', async () => {
    mockGet.mockResolvedValue(
      page(rowsFor('s', 3, 'user1'), { total: 3, page: 1, limit: 100, hasMore: false }) as never,
    );

    const sent = await fetchSentMessages('user1', 100);

    expect(sent).toHaveLength(3);
    expect(mockGet).toHaveBeenCalledWith('/communication/messages', {
      params: { folder: 'sent', page: 1, limit: 100 },
    });
  });

  it('reports an oversized mailbox instead of silently truncating it', async () => {
    mockGet.mockResolvedValue(
      page(rowsFor('x', 100, 'other'), {
        total: MAILBOX_MAX_MESSAGES * 10,
        page: 1,
        limit: 100,
        hasMore: true,
      }) as never,
    );

    await expect(fetchInbox('user1', 100)).rejects.toThrow(
      new RegExp(`more than ${MAILBOX_MAX_MESSAGES} messages`),
    );
  });

  it('refuses to call a full page complete when the server sent no page metadata', async () => {
    mockGet.mockResolvedValue({ data: { data: rowsFor('y', 100, 'other') } } as never);
    await expect(fetchInbox('user1', 100)).rejects.toThrow(/cannot be reported as complete/);
  });

  it('fails loudly if the sent folder contains another user\'s message', async () => {
    mockGet.mockResolvedValue(
      page(
        [...rowsFor('s', 1, 'user1'), ...rowsFor('f', 1, 'someone-else')],
        { total: 2, page: 1, limit: 100, hasMore: false },
      ) as never,
    );
    await expect(fetchSentMessages('user1', 100)).rejects.toThrow(/sent by another user/);
  });

  it('decodes is_read and sender from the list-item shape the server sends', async () => {
    mockGet.mockResolvedValue(
      page(
        [
          {
            id: 'm1',
            sender_id: 'other',
            subject: 'Hello',
            content: 'body text',
            is_read: true,
            created_at: '2026-08-01T00:00:00.000Z',
            sender: { first_name: 'Ada', last_name: 'Byron' },
          },
        ],
        { total: 1, page: 1, limit: 100, hasMore: false },
      ) as never,
    );

    const [message] = await fetchInbox('user1', 100);

    expect(message.is_read).toBe(true);
    expect(message.content).toBe('body text');
    expect(message.sender).toEqual({ first_name: 'Ada', last_name: 'Byron' });
  });
});

describe('announcements query contract', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('unwraps the { data, meta } page into a list', async () => {
    mockGet.mockResolvedValue({
      data: { data: [{ id: 'a1', title: 'Closed Monday' }], meta: { total: 1 } },
    } as never);

    const announcements = await fetchAnnouncements();

    expect(Array.isArray(announcements)).toBe(true);
    expect(announcements).toHaveLength(1);
    expect(announcements[0]).toMatchObject({ id: 'a1' });
  });

  it('rejects a filter the endpoint does not declare instead of 400ing on the wire', async () => {
    mockGet.mockResolvedValue({ data: [] } as never);

    await expect(
      // `isPublished` is not on CommAnnouncementsQueryDto.
      fetchAnnouncements({ isPublished: true } as unknown as Record<string, never>),
    ).rejects.toThrow(/isPublished/);
    expect(mockGet).not.toHaveBeenCalled();
  });

  it('rejects the camelCase targetAudience the DTO never declared', async () => {
    mockGet.mockResolvedValue({ data: [] } as never);

    await expect(
      fetchAnnouncements({ targetAudience: ['all'] } as unknown as Record<string, never>),
    ).rejects.toThrow(/targetAudience/);
    expect(mockGet).not.toHaveBeenCalled();
  });
});
