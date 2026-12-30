/**
 * TEST support: an in-memory stand-in for the Prisma delegates the governed
 * records and their items use. It honours the operators those queries use
 * (equality, lt, lte, gt, startsWith, in, OR, AND, the publication relation
 * filter, orderBy, distinct, take), so a removed tenant or school predicate
 * changes what a test reads. The real constraints and triggers are proved
 * against PostgreSQL in governed-records.repo-contract.test.ts.
 */
import { randomUUID } from 'crypto';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';

/** The fake's delegates on a PrismaService shape, as other suites build one. */
export function asPrisma(fake: object): PrismaService {
  const shell: unknown = Object.create(PrismaService.prototype);
  if (!(shell instanceof PrismaService)) throw new Error('not a PrismaService');
  return Object.assign(shell, fake);
}

export type Row = Record<string, unknown>;

interface Query {
  where?: Row;
  orderBy?: Row | Row[];
  take?: number;
  distinct?: string[];
  data?: Row;
}

function compare(a: unknown, b: unknown): number {
  const x = a instanceof Date ? a.getTime() : (a as string | number);
  const y = b instanceof Date ? b.getTime() : (b as string | number);
  return x < y ? -1 : x > y ? 1 : 0;
}

function matchValue(value: unknown, filter: unknown): boolean {
  if (filter === null) return value === null || value === undefined;
  if (typeof filter !== 'object' || filter instanceof Date)
    return compare(value, filter) === 0;
  const f = filter as Row;
  return Object.entries(f).every(([op, arg]) => {
    if (op === 'is')
      return value !== null && value !== undefined && matches(value, arg);
    if (op === 'isNot') return value !== null && value !== undefined;
    if (op === 'not') return !matchValue(value, arg);
    if (value === null || value === undefined) return false;
    if (op === 'lt') return compare(value, arg) < 0;
    if (op === 'lte') return compare(value, arg) <= 0;
    if (op === 'gt') return compare(value, arg) > 0;
    if (op === 'startsWith') return (value as string).startsWith(arg as string);
    if (op === 'in') return (arg as unknown[]).includes(value);
    throw new Error(`unsupported operator ${op}`);
  });
}

function matches(row: unknown, where: unknown): boolean {
  return Object.entries((where ?? {}) as Row).every(([key, filter]) => {
    if (filter === undefined) return true;
    if (key === 'OR') return (filter as Row[]).some((w) => matches(row, w));
    if (key === 'AND') return (filter as Row[]).every((w) => matches(row, w));
    return matchValue((row as Row)[key], filter);
  });
}

function duplicate(): Error {
  return new Prisma.PrismaClientKnownRequestError('unique', {
    code: 'P2002',
    clientVersion: 'test',
  });
}

/** A nested `{ create }` write, stored as the related row it names. */
function nested(data: Row = {}): Row {
  return Object.fromEntries(
    Object.entries(data).map(([key, value]) =>
      typeof value === 'object' && value !== null && 'create' in value
        ? [key, nested(value.create as Row)]
        : [key, value],
    ),
  );
}

export class MemoryTable {
  rows: Row[] = [];

  constructor(
    private readonly uniques: string[][] = [],
    private readonly defaults: () => Row = () => ({}),
    private readonly relate: (row: Row) => Row = (row) => row,
  ) {}

  private select(query: Query = {}): Row[] {
    const orders = [query.orderBy ?? []].flat();
    let found = this.rows
      .map((row) => this.relate(row))
      .filter((row) => matches(row, query.where));
    found = [...found].sort((a, b) => {
      for (const order of orders) {
        const [key, direction] = Object.entries(order)[0];
        const result = compare(a[key], b[key]);
        if (result) return direction === 'desc' ? -result : result;
      }
      return 0;
    });
    if (query.distinct) {
      const seen = new Set<string>();
      found = found.filter((row) => {
        const id = JSON.stringify(query.distinct?.map((k) => row[k]));
        if (seen.has(id)) return false;
        seen.add(id);
        return true;
      });
    }
    return found.slice(0, query.take);
  }

  findFirst = (query?: Query) => Promise.resolve(this.select(query)[0] ?? null);
  findUnique = this.findFirst;
  findMany = (query?: Query) => Promise.resolve(this.select(query));
  create = (query: Query) =>
    new Promise<Row>((resolve) => {
      const row: Row = {
        id: randomUUID(),
        ...this.defaults(),
        ...nested(query.data),
      };
      for (const key of this.uniques) {
        if (this.rows.some((other) => key.every((k) => other[k] === row[k])))
          throw duplicate();
      }
      this.rows.push(row);
      resolve(this.relate(row));
    });
  updateMany = (query: Query) => {
    const found = this.rows.filter((row) => matches(row, query.where));
    found.forEach((row) => Object.assign(row, query.data));
    return Promise.resolve({ count: found.length });
  };
}

function governedPair(scoped: string[], series = ['family', 'record_key']) {
  const publications = new MemoryTable(
    [['draft_id'], [...scoped, 'intent_id']],
    () => ({ published_at: new Date() }),
  );
  const drafts = new MemoryTable(
    [
      [...scoped, ...series, 'version'],
      [...scoped, 'intent_id'],
    ],
    () => ({ drafted_at: new Date() }),
    (row) => ({
      ...row,
      publication: publications.rows.find((p) => p.draft_id === row.id) ?? null,
    }),
  );
  return { drafts, publications };
}

/** A fresh fake database; add the tables an item needs through `tables`. */
export function governedMemory<T extends Record<string, MemoryTable>>(
  tables: T,
) {
  const platform = governedPair([]);
  const school = governedPair(['tenant_id', 'organization_id']);
  const callback = governedPair([], ['record_key']);
  const db = {
    platform_record_drafts: platform.drafts,
    platform_record_publications: platform.publications,
    governed_callback_account_drafts: callback.drafts,
    governed_callback_account_publications: callback.publications,
    school_record_drafts: school.drafts,
    school_governed_record_publications: school.publications,
    ...tables,
    // The transaction-scoped record lock; one process needs none.
    $executeRaw: (_sql: unknown, _name: unknown): Promise<number> =>
      Promise.resolve(0),
    $transaction: async <R>(run: (tx: unknown) => Promise<R>): Promise<R> =>
      run(db),
  };
  return db;
}
