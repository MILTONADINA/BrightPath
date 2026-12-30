/**
 * Minimal Prisma-shaped in-memory store for adverse persistence cases
 * (feature 15 FR-004). It implements exactly the where/data semantics the
 * audit-chain and lease code use — equality (null-aware, Date/bigint by
 * value), `in`, `lt/lte/gt/gte`, `OR`/`AND`, `{ increment }` — plus a
 * `$transaction` that ROLLS BACK every table on throw, so an injected audit
 * failure must undo the business, outbox and idempotency writes too.
 *
 * It is a fast falsification harness, not a substitute for the real-PostgreSQL
 * integration cases the spec's test plan also requires.
 */
import { Prisma } from '@prisma/client';

type Row = Record<string, unknown>;
type Where = Record<string, unknown>;

function same(a: unknown, b: unknown): boolean {
  if (a instanceof Date && b instanceof Date)
    return a.getTime() === b.getTime();
  if (a === undefined) a = null;
  if (b === undefined) b = null;
  return a === b;
}

function cmp(a: unknown, b: unknown): number {
  const x = a instanceof Date ? a.getTime() : (a as number | bigint | string);
  const y = b instanceof Date ? b.getTime() : (b as number | bigint | string);
  return x < y ? -1 : x > y ? 1 : 0;
}

function matchField(value: unknown, cond: unknown): boolean {
  const isOps =
    cond !== null &&
    typeof cond === 'object' &&
    !(cond instanceof Date) &&
    Object.keys(cond).some((k) =>
      ['in', 'lt', 'lte', 'gt', 'gte', 'not'].includes(k),
    );
  if (!isOps) return same(value, cond);
  const ops = cond as Record<string, unknown>;
  if ('in' in ops && !(ops.in as unknown[]).some((v) => same(value, v)))
    return false;
  if (value === null || value === undefined) {
    return (
      !('lt' in ops || 'lte' in ops || 'gt' in ops || 'gte' in ops) &&
      (!('not' in ops) || !same(value, ops.not))
    );
  }
  if ('lt' in ops && !(cmp(value, ops.lt) < 0)) return false;
  if ('lte' in ops && !(cmp(value, ops.lte) <= 0)) return false;
  if ('gt' in ops && !(cmp(value, ops.gt) > 0)) return false;
  if ('gte' in ops && !(cmp(value, ops.gte) >= 0)) return false;
  if ('not' in ops && same(value, ops.not)) return false;
  return true;
}

export function matchesWhere(row: Row, where: Where = {}): boolean {
  return Object.entries(where).every(([key, cond]) => {
    if (cond === undefined) return true;
    if (key === 'OR')
      return (cond as Where[]).some((w) => matchesWhere(row, w));
    if (key === 'AND')
      return (cond as Where[]).every((w) => matchesWhere(row, w));
    return matchField(row[key], cond);
  });
}

type OrderBy =
  Record<string, 'asc' | 'desc'> | Array<Record<string, 'asc' | 'desc'>>;

function sortRows(rows: Row[], orderBy?: OrderBy): Row[] {
  if (!orderBy) return rows;
  const keys = (Array.isArray(orderBy) ? orderBy : [orderBy]).flatMap((o) =>
    Object.entries(o),
  );
  return [...rows].sort((a, b) => {
    for (const [k, dir] of keys) {
      const c = cmp(a[k], b[k]);
      if (c !== 0) return dir === 'desc' ? -c : c;
    }
    return 0;
  });
}

function pick(row: Row, select?: Record<string, boolean>): Row {
  if (!select) return { ...row };
  return Object.fromEntries(
    Object.keys(select)
      .filter((k) => select[k])
      .map((k) => [k, row[k]]),
  );
}

function applyData(row: Row, data: Row): void {
  for (const [k, v] of Object.entries(data)) {
    if (v && typeof v === 'object' && 'increment' in (v as Row)) {
      row[k] = (row[k] as number) + (v as { increment: number }).increment;
    } else if (v !== undefined) {
      row[k] = v;
    }
  }
}

/** The same error class Prisma raises, so production P2002 handling runs. */
export function uniqueViolation(cols: string[]): Error {
  return new Prisma.PrismaClientKnownRequestError(
    `Unique constraint failed on (${cols.join(', ')})`,
    { code: 'P2002', clientVersion: 'adverse-fixture' },
  );
}

export class InMemoryTable {
  rows: Row[] = [];

  constructor(
    private readonly uniques: string[][] = [],
    private readonly faults: {
      create?: () => void;
      updateMany?: () => void;
    } = {},
  ) {}

  findFirst(
    args: {
      where?: Where;
      orderBy?: OrderBy;
      select?: Record<string, boolean>;
    } = {},
  ) {
    const found = sortRows(
      this.rows.filter((r) => matchesWhere(r, args.where)),
      args.orderBy,
    )[0];
    return Promise.resolve(found ? pick(found, args.select) : null);
  }

  findMany(
    args: {
      where?: Where;
      orderBy?: OrderBy;
      select?: Record<string, boolean>;
      take?: number;
    } = {},
  ) {
    const sorted = sortRows(
      this.rows.filter((r) => matchesWhere(r, args.where)),
      args.orderBy,
    );
    return Promise.resolve(
      sorted
        .slice(0, args.take ?? sorted.length)
        .map((r) => pick(r, args.select)),
    );
  }

  count(args: { where?: Where } = {}) {
    return Promise.resolve(
      this.rows.filter((r) => matchesWhere(r, args.where)).length,
    );
  }

  // An injected fault throws inside the executor, so it rejects.
  create(args: { data: Row }) {
    return new Promise<Row>((resolve) => {
      this.faults.create?.();
      for (const cols of this.uniques) {
        if (
          this.rows.some((r) => cols.every((c) => same(r[c], args.data[c])))
        ) {
          throw uniqueViolation(cols);
        }
      }
      const row = { ...args.data };
      this.rows.push(row);
      resolve({ ...row });
    });
  }

  updateMany(args: { where?: Where; data: Row }) {
    return new Promise<{ count: number }>((resolve) => {
      this.faults.updateMany?.();
      const hit = this.rows.filter((r) => matchesWhere(r, args.where));
      hit.forEach((r) => applyData(r, args.data));
      resolve({ count: hit.length });
    });
  }

  snapshot(): Row[] {
    return this.rows.map((r) => ({ ...r }));
  }
}

/** A Prisma-like client over named tables with rollback-on-throw transactions. */
export type InMemoryPrisma<T extends Record<string, InMemoryTable>> = T & {
  $executeRaw: () => Promise<number>;
  $transaction: <R>(fn: (tx: InMemoryPrisma<T>) => Promise<R>) => Promise<R>;
};

export function createInMemoryPrisma<T extends Record<string, InMemoryTable>>(
  tables: T,
): InMemoryPrisma<T> {
  const client: InMemoryPrisma<T> = {
    ...tables,
    $executeRaw: () => Promise.resolve(0),
    $transaction: async <R>(
      fn: (tx: InMemoryPrisma<T>) => Promise<R>,
    ): Promise<R> => {
      const saved = Object.fromEntries(
        Object.entries(tables).map(([name, t]) => [name, t.snapshot()]),
      );
      try {
        return await fn(client);
      } catch (err) {
        for (const [name, t] of Object.entries(tables)) t.rows = saved[name];
        throw err;
      }
    },
  };
  return client;
}
