import { PrismaService } from '../prisma/prisma.service';
import { findResearchProjectPage } from './research-project-page.helper';

describe('findResearchProjectPage (keyset)', () => {
  const rows = (n: number) =>
    Array.from({ length: n }, (_, i) => ({ id: `r${i + 1}` }));
  const make = (found: unknown[], total: number) => {
    const findMany = jest.fn().mockResolvedValue(found);
    const count = jest.fn().mockResolvedValue(total);
    return {
      findMany,
      count,
      db: {
        research_projects: { findMany, count },
      } as unknown as PrismaService,
    };
  };
  const where = { tenant_id: 't1' };

  it('reads limit + 1 rows ordered by id under the caller where and reports the cursor', async () => {
    const { db, findMany } = make(rows(3), 7);
    const page = await findResearchProjectPage(db, where, { limit: 2 });
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({ take: 3, orderBy: { id: 'asc' }, where }),
    );
    expect(page.meta).toEqual({
      total: 7,
      limit: 2,
      hasMore: true,
      nextCursor: 'r2',
    });
  });

  it('clamps an oversized or non-positive limit to 1..100 and defaults to 25', async () => {
    const big = make([], 0);
    await findResearchProjectPage(big.db, where, { limit: 5000 });
    expect(big.findMany.mock.calls[0][0].take).toBe(101);
    const small = make([], 0);
    await findResearchProjectPage(small.db, where, { limit: 0 });
    expect(small.findMany.mock.calls[0][0].take).toBe(2);
    const none = make([], 0);
    await findResearchProjectPage(none.db, where);
    expect(none.findMany.mock.calls[0][0].take).toBe(26);
  });

  it('applies the cursor to the page query but not to the total', async () => {
    const { db, findMany, count } = make(rows(1), 7);
    await findResearchProjectPage(db, where, { limit: 2, after: 'c1' });
    expect(findMany.mock.calls[0][0].where).toEqual({
      ...where,
      id: { gt: 'c1' },
    });
    expect(count).toHaveBeenCalledWith({ where });
  });
});
