import type { PrismaService } from '../prisma/prisma.service';
import type { SessionsQueryDto } from './dto/activities.dto';
import {
  findActivitySessionPage,
  sessionFiltersFromQuery,
  sessionListWhere,
} from './activities-sessions-page.helper';

const TODAY = new Date('2026-10-19T00:00:00.000Z');
jest.mock('../common/tenant-timezone.util', () => ({
  startOfTenantLocalDay: jest.fn(() =>
    Promise.resolve(new Date('2026-10-19T00:00:00.000Z')),
  ),
}));

const prisma = {} as PrismaService;
const SCOPE = { extra_curricular_activities: { organization_id: 'o' } };

describe('sessionListWhere', () => {
  it('keeps tenant and school scope and starts the upcoming window today', async () => {
    const where = await sessionListWhere(prisma, 't1', SCOPE, {
      upcoming: true,
    });
    expect(where).toEqual({
      tenant_id: 't1',
      ...SCOPE,
      session_date: { gte: TODAY },
    });
  });

  it('intersects upcoming with a window: an earlier fromDate cannot widen it', async () => {
    const fromDate = new Date('2026-01-01');
    const toDate = new Date('2026-12-31');
    const where = await sessionListWhere(prisma, 't1', SCOPE, {
      upcoming: true,
      fromDate,
      toDate,
    });
    expect(where.session_date).toEqual({ gte: TODAY, lte: toDate });
  });

  it('uses a later fromDate as the tighter lower bound over upcoming', async () => {
    const fromDate = new Date('2026-11-01');
    const where = await sessionListWhere(prisma, 't1', SCOPE, {
      upcoming: true,
      fromDate,
    });
    expect(where.session_date).toEqual({ gte: fromDate });
  });

  it('keeps upcoming when only a toDate is supplied', async () => {
    const toDate = new Date('2026-01-31');
    const where = await sessionListWhere(prisma, 't1', SCOPE, {
      upcoming: true,
      toDate,
    });
    expect(where.session_date).toEqual({ gte: TODAY, lte: toDate });
  });

  it('applies a plain window when upcoming is off', async () => {
    const fromDate = new Date('2026-01-01');
    const toDate = new Date('2026-01-31');
    const where = await sessionListWhere(prisma, 't1', SCOPE, {
      fromDate,
      toDate,
    });
    expect(where.session_date).toEqual({ gte: fromDate, lte: toDate });
  });
});

describe('sessionFiltersFromQuery', () => {
  it('parses dates and the wire-string upcoming flag, and carries the cursor', () => {
    const query = {
      activityId: 'a1',
      fromDate: '2026-01-01',
      upcoming: 'true',
      limit: 10,
      after: 'c',
    } as SessionsQueryDto;
    expect(sessionFiltersFromQuery(query)).toEqual({
      activityId: 'a1',
      fromDate: new Date('2026-01-01'),
      toDate: undefined,
      upcoming: true,
      limit: 10,
      after: 'c',
    });
    expect(sessionFiltersFromQuery({} as SessionsQueryDto).upcoming).toBe(
      false,
    );
  });
});

describe('findActivitySessionPage (keyset)', () => {
  const rows = (n: number) =>
    Array.from({ length: n }, (_, i) => ({ id: `s${i + 1}` }));
  const make = (found: unknown[], total: number) => {
    const findMany = jest.fn().mockResolvedValue(found);
    const count = jest.fn().mockResolvedValue(total);
    return {
      findMany,
      count,
      db: {
        activity_sessions: { findMany, count },
      } as unknown as PrismaService,
    };
  };
  const where = { tenant_id: 't1', ...SCOPE };

  it('reads limit + 1 rows ordered by id and reports the next cursor', async () => {
    const { db, findMany } = make(rows(3), 7);
    const page = await findActivitySessionPage(db, where, { limit: 2 });
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({ take: 3, orderBy: { id: 'asc' }, where }),
    );
    expect(page.data.map(({ id }) => id)).toEqual(['s1', 's2']);
    expect(page.meta).toEqual({
      total: 7,
      limit: 2,
      hasMore: true,
      nextCursor: 's2',
    });
  });

  it('applies the cursor to the page query but not to the total', async () => {
    const { db, findMany, count } = make(rows(1), 7);
    const page = await findActivitySessionPage(db, where, {
      limit: 2,
      after: 'cursor-id',
    });
    expect(findMany.mock.calls[0][0].where).toEqual({
      ...where,
      id: { gt: 'cursor-id' },
    });
    expect(count).toHaveBeenCalledWith({ where });
    expect(page.meta).toMatchObject({ hasMore: false, nextCursor: null });
  });

  it('clamps an oversized or non-positive limit to 1..100 and defaults to 25', async () => {
    const big = make([], 0);
    await findActivitySessionPage(big.db, where, { limit: 5000 });
    expect(big.findMany.mock.calls[0][0].take).toBe(101);
    const small = make([], 0);
    await findActivitySessionPage(small.db, where, { limit: 0 });
    expect(small.findMany.mock.calls[0][0].take).toBe(2);
    const none = make([], 0);
    await findActivitySessionPage(none.db, where);
    expect(none.findMany.mock.calls[0][0].take).toBe(26);
  });
});
