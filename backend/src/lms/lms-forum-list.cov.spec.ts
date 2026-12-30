import { BadRequestException } from '@nestjs/common';

jest.mock('./lms-forum-lifecycle.rows', () => ({
  FORUM_COLUMNS: 'cols',
  forumEffectiveRoles: jest.fn((_a: unknown, org: string | null) => [
    org ?? 'tenant',
  ]),
  forumLifecycleView: jest.fn((row: { id: string }) => ({ id: row.id })),
}));
jest.mock('../common/graph-lms-forum-model-policy-helper', () => ({
  holdsForumDraftRead: jest.fn(
    (_g: unknown, roles: string[]) =>
      roles[0] === 'o1' || roles[0] === 'tenant',
  ),
  forumCapabilityFlags: jest.fn((_g: unknown, roles: string[]) => ({ roles })),
}));

import { listLmsForums } from './lms-forum-list.helper';

const actor = (over: Record<string, unknown> = {}) =>
  ({
    tenantId: 't1',
    actorId: 'u1',
    roleScope: { tenantWide: false, organizationIds: ['o1', 'o2'] },
    ...over,
  }) as never;
const row = (id: string, at: string, org = 'o1') => ({
  id,
  created_at: new Date(at),
  organization_id: org,
});
const cursorOf = (t: string, i: string) =>
  Buffer.from(JSON.stringify({ t, i })).toString('base64url');

function prismaReturning(rows: unknown[]) {
  const queryRaw = jest.fn(async () => rows);
  return { queryRaw, prisma: { $queryRaw: queryRaw } as never };
}

describe('listLmsForums paging', () => {
  it('rejects a malformed or non-date cursor before querying', async () => {
    const { prisma, queryRaw } = prismaReturning([]);
    await expect(
      listLmsForums(prisma, {} as never, actor(), {
        cursor: '!!!not-base64-json',
      } as never),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      listLmsForums(prisma, {} as never, actor(), {
        cursor: cursorOf('not-a-date', 'x'),
      } as never),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      listLmsForums(prisma, {} as never, actor(), {
        cursor: Buffer.from(JSON.stringify({ t: 1, i: 2 })).toString(
          'base64url',
        ),
      } as never),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(queryRaw).not.toHaveBeenCalled();
  });

  it('applies a valid cursor and the school draft predicate, and returns the next cursor when more rows exist', async () => {
    const { prisma, queryRaw } = prismaReturning([
      row('f3', '2026-03-03T00:00:00Z'),
      row('f2', '2026-03-02T00:00:00Z'),
      row('f1', '2026-03-01T00:00:00Z'),
    ]);
    const out = await listLmsForums(prisma, {} as never, actor(), {
      cursor: cursorOf('2026-04-01T00:00:00Z', 'zzz'),
      limit: 2,
    } as never);
    expect(out.items.map((i: { id: string }) => i.id)).toEqual(['f3', 'f2']);
    expect(out.items[0]).toMatchObject({ capabilities: { roles: ['o1'] } });
    expect(
      JSON.parse(Buffer.from(out.next_cursor!, 'base64url').toString()),
    ).toEqual({ t: '2026-03-02T00:00:00.000Z', i: 'f2' });
    const values = (queryRaw.mock.calls[0] as unknown as unknown[]).slice(1);
    expect(values).toEqual(
      expect.arrayContaining([
        't1',
        'u1',
        ['o1', 'o2'],
        ['o1'],
        '2026-04-01T00:00:00Z',
        'zzz',
        3,
      ]),
    );
  });

  it('has no next cursor on the last page and clamps the limit to 100', async () => {
    const { prisma, queryRaw } = prismaReturning([
      row('f1', '2026-03-01T00:00:00Z'),
    ]);
    const out = await listLmsForums(
      prisma,
      {} as never,
      actor({ roleScope: { tenantWide: true, organizationIds: [] } }),
      { limit: 5000 } as never,
    );
    expect(out.next_cursor).toBeNull();
    const values = (queryRaw.mock.calls[0] as unknown as unknown[]).slice(1);
    expect(values).toContain(101);
    expect(values).toContain(true);
  });
});
