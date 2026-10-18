import { randomUUID } from 'crypto';
import {
  FakeRow,
  Row,
  asRows,
  assertWhereAcceptedByPrisma,
  assertDataAcceptedByPrisma,
} from './library-fake-db-shape';
import { FakeTxn, lockRow } from './library-fake-db-locks';
import {
  fakeMatch,
  Ordered,
  fakeUniqueViolation,
} from './library-fake-db-match';

/**
 * Tests may force a macrotask yield before every operation so that concurrent
 * requests genuinely interleave between their read and their compare-and-set.
 */
export const FAKE_HOOKS = { yieldOps: false, seed: 1 };
export function fakeJitter(): boolean {
  FAKE_HOOKS.seed = (FAKE_HOOKS.seed * 1103515245 + 12345) % 2147483648;
  return FAKE_HOOKS.seed % 3 !== 0;
}

export interface Args {
  where?: Row;
  select?: Row;
  orderBy?: unknown;
  take?: number;
  skip?: number;
  cursor?: { id: unknown };
}

export type Group = Row & { _count: { _all: number } };

export class FakeTable {
  rows: FakeRow[] = [];
  calls: string[] = [];
  constructor(
    /** The Prisma model this table stands in for (its shape is read from the schema). */
    private readonly model: string,
    private readonly defaults: () => Row,
    private readonly uniques: Array<
      [string, string[], ((r: Row) => boolean)?]
    > = [],
  ) {}

  private checkUnique(row: Row, ignore?: Row) {
    for (const [name, cols, partial] of this.uniques) {
      if (partial && !partial(row)) continue;
      if (cols.some((c) => row[c] === null || row[c] === undefined)) continue;
      const clash = this.rows.some(
        (r) =>
          r !== ignore &&
          (!partial || partial(r)) &&
          cols.every((c) => r[c] === row[c]),
      );
      if (clash) throw fakeUniqueViolation(name);
    }
  }

  api = (undo: Array<() => void>, txn?: FakeTxn) => {
    const model = this.model;
    const pick = (row: Row, select?: Row): Row =>
      select
        ? Object.fromEntries(
            Object.keys(select)
              .filter((k) => select[k])
              .map((k) => [k, row[k]]),
          )
        : { ...row };
    const order = (rows: Row[], orderBy: unknown): Row[] => {
      const specs = asRows(orderBy ?? []);
      return [...rows].sort((a, b) => {
        for (const spec of specs) {
          const [[k, dir]] = Object.entries(spec) as [[string, string]];
          if ((a[k] as Ordered) < (b[k] as Ordered))
            return dir === 'desc' ? 1 : -1;
          if ((a[k] as Ordered) > (b[k] as Ordered))
            return dir === 'desc' ? -1 : 1;
        }
        return 0;
      });
    };
    const apply = (row: Row, data: Row) => {
      // Compute the next row first so a violated unique index leaves the row untouched.
      const next = { ...row };
      for (const [k, v] of Object.entries(data)) {
        if (v === undefined) continue;
        next[k] =
          v && typeof v === 'object' && 'increment' in v
            ? (row[k] as number) + (v.increment as number)
            : v;
      }
      this.checkUnique(next, row);
      const before = { ...row };
      Object.assign(row, next);
      undo.push(() => Object.assign(row, before));
    };
    const matching = (where: Row | undefined): Row[] => {
      assertWhereAcceptedByPrisma(model, where);
      return this.rows.filter((r) => fakeMatch(r, where));
    };
    const api = {
      create: ({ data }: { data: Row }): Row => {
        assertDataAcceptedByPrisma(model, data, true);
        const row: Row = {
          ...this.defaults(),
          ...Object.fromEntries(
            Object.entries(data).filter(([, v]) => v !== undefined),
          ),
        };
        if (row.id === undefined && 'id' in this.defaults())
          row.id = randomUUID();
        this.checkUnique(row);
        this.rows.push(row);
        undo.push(() => this.rows.splice(this.rows.indexOf(row), 1));
        return { ...row };
      },
      findFirst: ({ where, select, orderBy }: Args = {}): Row | null => {
        const hit = order(matching(where), orderBy)[0];
        return hit ? pick(hit, select) : null;
      },
      findUnique: ({ where, select }: Args): Row | null => {
        const hit = matching(where)[0];
        return hit ? pick(hit, select) : null;
      },
      findMany: ({
        where,
        select,
        orderBy,
        take,
        cursor,
        skip,
      }: Args = {}): Row[] => {
        let rows = order(matching(where), orderBy);
        if (cursor)
          rows = rows.slice(
            rows.findIndex((r) => r.id === cursor.id) + (skip ?? 0),
          );
        return rows.slice(0, take ?? rows.length).map((r) => pick(r, select));
      },
      updateMany: async ({
        where,
        data,
      }: {
        where?: Row;
        data: Row;
      }): Promise<{ count: number }> => {
        assertWhereAcceptedByPrisma(model, where);
        assertDataAcceptedByPrisma(model, data, false);
        // UPDATE locks each candidate row (waiting for its holder), then re-checks
        // the predicate against the row as the holder left it.
        let count = 0;
        for (const row of this.rows.filter((r) => fakeMatch(r, where))) {
          await lockRow(txn, row);
          if (!fakeMatch(row, where)) continue;
          apply(row, data);
          count += 1;
        }
        return { count };
      },
      count: ({ where }: Args = {}): number => matching(where).length,
      aggregate: ({
        where,
        _sum,
      }: {
        where?: Row;
        _sum: Row;
      }): { _sum: Row } => {
        const hits = matching(where);
        return {
          _sum: Object.fromEntries(
            Object.keys(_sum).map((k) => [
              k,
              hits.length
                ? hits.reduce((total, r) => total + (r[k] as number), 0)
                : null,
            ]),
          ),
        };
      },
      groupBy: ({ by, where }: { by: string[]; where?: Row }): Group[] => {
        const groups = new Map<string, Group>();
        for (const r of matching(where)) {
          const key = by.map((k) => String(r[k])).join('|');
          const g: Group = groups.get(key) ?? {
            ...Object.fromEntries(by.map((k) => [k, r[k]])),
            _count: { _all: 0 },
          };
          g._count._all += 1;
          groups.set(key, g);
        }
        return [...groups.values()];
      },
    };
    // Every operation is asynchronous to its caller, may yield to other
    // transactions first, and is recorded in `calls`.
    const wrap =
      <A extends unknown[], R>(name: string, fn: (...args: A) => R) =>
      async (...args: A): Promise<Awaited<R>> => {
        if (FAKE_HOOKS.yieldOps && fakeJitter())
          await new Promise((resolve) => setImmediate(resolve));
        this.calls.push(name);
        return await fn(...args);
      };
    return {
      create: wrap('create', api.create),
      findFirst: wrap('findFirst', api.findFirst),
      findUnique: wrap('findUnique', api.findUnique),
      findMany: wrap('findMany', api.findMany),
      updateMany: wrap('updateMany', api.updateMany),
      count: wrap('count', api.count),
      aggregate: wrap('aggregate', api.aggregate),
      groupBy: wrap('groupBy', api.groupBy),
    };
  };
}
