import { PrismaService } from '../prisma/prisma.service';
import { listActivityParticipation } from './activities-participation-page.helper';

describe('listActivityParticipation (keyset)', () => {
  const rows = (n: number) =>
    Array.from({ length: n }, (_, i) => ({ id: `p${i + 1}` }));
  const make = (
    found: unknown[],
    total: number,
    roleRows = [{ role: 'admin', organization_id: null }],
  ) => {
    const findMany = jest.fn().mockResolvedValue(found);
    const count = jest.fn().mockResolvedValue(total);
    return {
      findMany,
      count,
      db: {
        user_roles: { findMany: jest.fn().mockResolvedValue(roleRows) },
        activity_participation: { findMany, count },
      } as unknown as PrismaService,
    };
  };

  it('reads limit + 1 rows ordered by id, tenant-predicated, and reports the cursor', async () => {
    const { db, findMany } = make(rows(3), 7);
    const page = await listActivityParticipation(db, 't1', { limit: 2 }, 'u1');
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        take: 3,
        orderBy: { id: 'asc' },
        where: expect.objectContaining({ tenant_id: 't1' }),
      }),
    );
    expect(page.data.map(({ id }) => id)).toEqual(['p1', 'p2']);
    expect(page.meta).toEqual({
      total: 7,
      limit: 2,
      hasMore: true,
      nextCursor: 'p2',
    });
  });

  it('clamps an oversized or non-positive limit to 1..100 and defaults to 25', async () => {
    const big = make([], 0);
    await listActivityParticipation(big.db, 't1', { limit: 5000 }, 'u1');
    expect(big.findMany.mock.calls[0][0].take).toBe(101);
    const small = make([], 0);
    await listActivityParticipation(small.db, 't1', { limit: 0 }, 'u1');
    expect(small.findMany.mock.calls[0][0].take).toBe(2);
    const none = make([], 0);
    await listActivityParticipation(none.db, 't1', {}, 'u1');
    expect(none.findMany.mock.calls[0][0].take).toBe(26);
  });

  it('applies the cursor to the page query but not to the total', async () => {
    const { db, findMany, count } = make(rows(1), 7);
    await listActivityParticipation(db, 't1', { limit: 2, after: 'c1' }, 'u1');
    expect(findMany.mock.calls[0][0].where.id).toEqual({ gt: 'c1' });
    expect(count.mock.calls[0][0].where.id).toBeUndefined();
  });

  it('carries the school predicate for a school-scoped caller', async () => {
    const { db, findMany } = make([], 0, [
      { role: 'teacher', organization_id: 'org-A' },
    ]);
    await listActivityParticipation(db, 't1', {}, 'u1');
    expect(JSON.stringify(findMany.mock.calls[0][0].where)).toContain('org-A');
  });
});
