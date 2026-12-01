import { Test } from '@nestjs/testing';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { GrantListPostgresFixture } from '../auth/role-grants/role-grants-list.spec-helper';
import {
  encodeCompoundListCursor,
  encodeListCursor,
  type ListCursorBinding,
} from './bound-list-cursor.helper';
import { ErrorCode } from './errors/error-codes';
import { resetPurposeKeysForTest } from './purpose-keys.helper';

export const g42Id = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
export type G42Row = Record<string, unknown> & { id: string };

/** Microseconds after 10:00:00 UTC on 2026-01-01: fixed width, so text orders like time. */
export const g42Micro = (us: number) =>
  `2026-01-01T10:00:00.${String(us).padStart(6, '0')}Z`;
/** A calendar day in January 2026 (monotonic in `n`), for @db.Date columns. */
export const g42Day = (n: number) => new Date(Date.UTC(2026, 0, n));
/**
 * Time index per base row: 2 and 4 tie, 6 and 8 tie, 10 and 12 are one
 * microsecond apart (the same millisecond). Row 5 is inserted between pages.
 */
const G42_TIME_US: Record<number, number> = {
  2: 10,
  4: 10,
  5: 25,
  6: 20,
  8: 20,
  10: 30,
  12: 31,
};
export const g42Time = (n: number) => G42_TIME_US[n] ?? 100 + n;

function record(value: unknown): value is Record<string, unknown> {
  return (
    value !== null &&
    typeof value === 'object' &&
    !Array.isArray(value) &&
    !(value instanceof Date)
  );
}
/** Dates compare by instant; everything else by text (fixed-width text orders like its value). */
function cmp(a: unknown, b: unknown): number {
  const x = a instanceof Date ? a.getTime() : a;
  const y = b instanceof Date ? b.getTime() : b;
  if (typeof x === 'number' && typeof y === 'number') return x - y;
  const left = String(x);
  const right = String(y);
  if (left === right) return 0;
  return left < right ? -1 : 1;
}
type Direction = 'asc' | 'desc';
/** Equality by value: two Date objects for the same instant are equal. */
function sameValue(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  return a instanceof Date && b instanceof Date && a.getTime() === b.getTime();
}
export type G42OrderBy =
  Record<string, Direction> | Record<string, Direction>[];

/** Evaluate the production Prisma predicate, including nested authority branches. */
export function g42Matches(
  row: Record<string, unknown>,
  where: Record<string, unknown>,
): boolean {
  return Object.entries(where).every(([key, condition]) => {
    if (key === 'OR' && Array.isArray(condition))
      return condition.some((c) => record(c) && g42Matches(row, c));
    if (key === 'AND' && Array.isArray(condition))
      return condition.every((c) => record(c) && g42Matches(row, c));
    const value = row[key];
    if (!record(condition)) return sameValue(value, condition);
    if ('is' in condition)
      return (
        record(value) && record(condition.is) && g42Matches(value, condition.is)
      );
    if ('in' in condition)
      return Array.isArray(condition.in) && condition.in.includes(value);
    if ('not' in condition) return value !== condition.not;
    if ('gt' in condition) return value != null && cmp(value, condition.gt) > 0;
    if ('gte' in condition)
      return value != null && cmp(value, condition.gte) >= 0;
    if ('lt' in condition) return value != null && cmp(value, condition.lt) < 0;
    if ('lte' in condition)
      return value != null && cmp(value, condition.lte) <= 0;
    return record(value) && g42Matches(value, condition);
  });
}
function sortRows(rows: G42Row[], orderBy: G42OrderBy): G42Row[] {
  const keys = (Array.isArray(orderBy) ? orderBy : [orderBy]).flatMap((o) =>
    Object.entries(o),
  );
  return [...rows].sort((a, b) => {
    for (const [field, direction] of keys) {
      const c = cmp(a[field], b[field]);
      if (c !== 0) return direction === 'desc' ? -c : c;
    }
    return 0;
  });
}
/**
 * In-memory table. `orderBy` is asserted when the production call passes one
 * (hydration by id passes none), and the rows are sorted by it, as Prisma would.
 */
export function g42Table(rows: G42Row[], orderBy: string | G42OrderBy = 'id') {
  const expectedOrder: G42OrderBy =
    typeof orderBy === 'string' ? { [orderBy]: 'asc' } : orderBy;
  const findMany = jest.fn(
    (args: {
      where: Record<string, unknown>;
      orderBy?: G42OrderBy;
      take?: number;
    }) => {
      if (args.orderBy !== undefined)
        expect(args.orderBy).toEqual(expectedOrder);
      if (args.take !== undefined) expect(args.take).toBeLessThanOrEqual(101);
      const matched = sortRows(
        rows.filter((r) => g42Matches(r, args.where)),
        args.orderBy ?? { id: 'asc' },
      );
      return Promise.resolve(
        args.take === undefined ? matched : matched.slice(0, args.take),
      );
    },
  );
  return { rows, findMany, count: jest.fn(() => Promise.resolve(rows.length)) };
}
export async function g42Prisma(value: object): Promise<PrismaService> {
  const module = await Test.createTestingModule({
    providers: [{ provide: PrismaService, useValue: value }],
  }).compile();
  return module.get(PrismaService);
}

/**
 * `$queryRaw` for a mocked Prisma client: the production keyset page SQL runs
 * in the repository's PostgreSQL-compatible runner over `rows` (real
 * timestamptz comparison). `ddl` declares the table; `columns` are inserted.
 */
export function g42RawPage(
  table: string,
  ddl: string,
  columns: readonly string[],
  rows: readonly Record<string, unknown>[],
) {
  const pg = new GrantListPostgresFixture();
  pg.exec(`CREATE TABLE ${table} (${ddl});`);
  for (const row of rows) {
    pg.prepare(
      `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`,
    ).run(
      ...columns.map((c) => {
        const value = row[c];
        return value instanceof Date ? value.toISOString() : (value ?? null);
      }),
    );
  }
  return jest.fn((sql: Prisma.Sql) =>
    Promise.resolve(
      pg
        .query(
          sql.text,
          sql.values.map((v) => (v instanceof Date ? v.toISOString() : v)),
        )
        .map((r) => ({ id: String(r.id), sort: String(r.sort) })),
    ),
  );
}
export interface G42Fixture {
  /** `desc`: `ORDER BY sort DESC, id DESC`; `asc` (default): `ORDER BY id ASC`. */
  order?: 'asc' | 'desc';
  binding: ListCursorBinding;
  /** A cursor the same list would mint under another endpoint (must be refused). */
  foreignCursor?: () => string;
  page(
    cursor?: string,
    change?: 'filter' | 'tenant' | 'school',
    limit?: number,
  ): Promise<{ ids: string[]; cursor: string | null }>;
  insert(n: number): void;
  read: jest.Mock;
}
/** Mint a cursor for another endpoint under the same binding (compound or id kind). */
export function g42ForeignCursor(
  binding: ListCursorBinding,
  id: string,
  sort?: string,
): string {
  const other = { ...binding, endpoint: 'GET /other-list' };
  if (binding.keyKind === 'timestamp-id' || binding.keyKind === 'date-id') {
    if (sort === undefined)
      throw new Error('compound foreign cursor needs a sort');
    return encodeCompoundListCursor(
      { sort, id },
      { ...other, keyKind: binding.keyKind },
    );
  }
  return encodeListCursor(id, other);
}
/** Shared assertions, but every adapter invokes its real production read path. */
export function g42ListContract(name: string, make: () => Promise<G42Fixture>) {
  describe(`G4.2 ${name} LIVE_KEYSET`, () => {
    const saved = process.env.ENCRYPTION_KEY;
    beforeEach(() => {
      process.env.ENCRYPTION_KEY = 'g42-enc-'.padEnd(37, 'x');
      resetPurposeKeysForTest();
    });
    afterAll(() => {
      if (saved === undefined) delete process.env.ENCRYPTION_KEY;
      else process.env.ENCRYPTION_KEY = saved;
      resetPurposeKeysForTest();
    });
    it.each(['filter', 'tenant', 'school'] as const)(
      'refuses changed %s before returning or reading rows',
      async (change) => {
        const f = await make();
        const first = await f.page();
        expect(first.cursor).not.toBeNull();
        f.read.mockClear();
        await expect(
          f.page(first.cursor ?? undefined, change),
        ).rejects.toMatchObject({ code: ErrorCode.PAGE_CURSOR_INVALID });
        expect(f.read).not.toHaveBeenCalled();
      },
    );
    it('refuses a cursor minted for another endpoint with PAGE.CURSOR.INVALID', async () => {
      const f = await make();
      const foreign = f.foreignCursor
        ? f.foreignCursor()
        : encodeListCursor(g42Id(4), {
            ...f.binding,
            endpoint: 'GET /other-list',
          });
      await expect(f.page(foreign)).rejects.toMatchObject({
        code: ErrorCode.PAGE_CURSOR_INVALID,
      });
      expect(f.read).not.toHaveBeenCalled();
    });
    it('traverses more than two pages without gaps or repeats after an insert', async () => {
      const f = await make();
      const first = await f.page();
      // desc: created_at/date DESC, id DESC. asc: id ASC.
      expect(first.ids).toEqual(
        (f.order === 'desc' ? [12, 10] : [2, 4]).map(g42Id),
      );
      f.insert(5);
      const ids = [...first.ids];
      let cursor = first.cursor;
      let pages = 1;
      while (cursor) {
        const next = await f.page(cursor);
        ids.push(...next.ids);
        cursor = next.cursor;
        if (++pages > 10) throw new Error('Traversal did not terminate');
      }
      expect(pages).toBeGreaterThan(2);
      // Row 5 sits at time 25us: after the frontier (10 at 30us) in desc order.
      expect(ids).toEqual(
        (f.order === 'desc'
          ? [12, 10, 5, 8, 6, 4, 2]
          : [2, 4, 5, 6, 8, 10, 12]
        ).map(g42Id),
      );
      expect(new Set(ids).size).toBe(ids.length);
    });
    it('neither skips nor repeats tied and same-millisecond rows at page size 1', async () => {
      const f = await make();
      const ids: string[] = [];
      let cursor: string | undefined;
      let pages = 0;
      do {
        const next = await f.page(cursor, undefined, 1);
        ids.push(...next.ids);
        cursor = next.cursor ?? undefined;
        if (++pages > 10) throw new Error('Traversal did not terminate');
      } while (cursor);
      expect(ids).toEqual(
        (f.order === 'desc' ? [12, 10, 8, 6, 4, 2] : [2, 4, 6, 8, 10, 12]).map(
          g42Id,
        ),
      );
    });
    it('caps the returned page at 100 with a bounded lookahead', async () => {
      const f = await make();
      for (let n = 20; n < 240; n++) f.insert(n);
      const page = await f.page(undefined, undefined, 1000);
      expect(page.ids).toHaveLength(100);
      expect(page.cursor).not.toBeNull();
    });
  });
}
