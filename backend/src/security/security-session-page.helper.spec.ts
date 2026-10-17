import { PrismaService } from '../prisma/prisma.service';
import { fetchActiveSessionPage } from './security-session-page.helper';

describe('fetchActiveSessionPage', () => {
  const session = (index: number) => ({
    id: `session-page-tag-${index}`,
    user_id: 'session-user-tag',
    tenant_id: 'session-tenant-tag',
    last_active_at: new Date(1_800_000_000_000 - index),
    ended_at: null,
    is_active: true,
  });

  let prisma: {
    profiles: { findFirst: jest.Mock };
    user_sessions: { findMany: jest.Mock };
  };

  beforeEach(() => {
    prisma = {
      profiles: {
        findFirst: jest.fn().mockResolvedValue({ id: 'session-user-tag' }),
      },
      user_sessions: { findMany: jest.fn() },
    };
  });

  it('returns a bounded first page with an explicit continuation signal', async () => {
    const rows = Array.from({ length: 101 }, (_, index) => session(index + 1));
    prisma.user_sessions.findMany.mockResolvedValue(rows);

    const result = await fetchActiveSessionPage(
      prisma as unknown as PrismaService,
      'session-user-tag',
      'session-tenant-tag',
      { limit: 100 },
    );

    expect(rows).not.toHaveLength(0);
    expect(result.items).toHaveLength(100);
    expect(result.items[0].id).toBe('session-page-tag-1');
    expect(result.pageInfo).toEqual({
      hasMore: true,
      nextCursor: 'session-page-tag-100',
    });
    expect(prisma.user_sessions.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        take: 101,
        where: expect.objectContaining({
          user_id: 'session-user-tag',
          tenant_id: 'session-tenant-tag',
          is_active: true,
          ended_at: null,
        }),
      }),
    );
  });

  it('uses the prior cursor and preserves a populated final page', async () => {
    const finalRows = [session(101), session(102)];
    prisma.user_sessions.findMany.mockResolvedValue(finalRows);

    const result = await fetchActiveSessionPage(
      prisma as unknown as PrismaService,
      'session-user-tag',
      'session-tenant-tag',
      { cursor: 'session-page-tag-100', limit: 100 },
    );

    expect(finalRows).not.toHaveLength(0);
    expect(result.items).toEqual(finalRows);
    expect(result.pageInfo).toEqual({ hasMore: false, nextCursor: null });
    expect(prisma.user_sessions.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        cursor: { id: 'session-page-tag-100' },
        skip: 1,
      }),
    );
  });

  it('preserves a legitimate single active session and excludes its token', async () => {
    const live = session(7);
    prisma.user_sessions.findMany.mockResolvedValue([live]);

    const result = await fetchActiveSessionPage(
      prisma as unknown as PrismaService,
      'session-user-tag',
      'session-tenant-tag',
    );

    expect(result.items).not.toHaveLength(0);
    expect(result.items).toEqual([live]);
    const select = prisma.user_sessions.findMany.mock.calls[0][0].select;
    expect(select.id).toBe(true);
    expect(select.session_token).toBeUndefined();
  });

  it('returns an explicit empty page without querying a foreign tenant', async () => {
    prisma.profiles.findFirst.mockResolvedValue(null);

    const result = await fetchActiveSessionPage(
      prisma as unknown as PrismaService,
      'foreign-user-tag',
      'session-tenant-tag',
    );

    expect(result).toEqual({
      items: [],
      pageInfo: { hasMore: false, nextCursor: null },
    });
    expect(prisma.user_sessions.findMany).not.toHaveBeenCalled();
  });
});
