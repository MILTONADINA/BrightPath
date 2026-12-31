/**
 * TEST support: an in-memory stand-in for the Prisma delegates the governed
 * school records touch. It honours every `where` predicate it is given, so a
 * removed tenant or school predicate is visible. The same scenarios also run
 * against the migrated database (*.repo-contract.test.ts).
 */
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

type Row = Record<string, unknown>;
interface Args {
  where?: Row;
  orderBy?: Row | Row[];
  take?: number;
  distinct?: string[];
  include?: Row;
  data?: Row;
}

const UNIQUE: Record<string, string[][]> = {
  school_record_versions: [
    ['tenant_id', 'intent_id'],
    ['tenant_id', 'organization_id', 'family', 'record_key', 'version_no'],
  ],
  school_record_publications: [['version_id'], ['tenant_id', 'intent_id']],
  developmental_milestones: [['id']],
};

const isUuidColumn = (column: string) =>
  column === 'id' || column.endsWith('_id');

const isRow = (value: unknown): value is Row =>
  value !== null && typeof value === 'object' && !(value instanceof Date);

/** Ordering of two comparable column values (numbers, strings, dates). */
const compare = (a: unknown, b: unknown): number => {
  const [x, y] = [a, b].map((v) => (v instanceof Date ? v.getTime() : v));
  if (x === y) return 0;
  if (typeof x === 'number' && typeof y === 'number') return x - y;
  return String(x) < String(y) ? -1 : 1;
};

const OPERATORS: Record<string, (value: unknown, arg: unknown) => boolean> = {
  in: (value, arg) => Array.isArray(arg) && arg.includes(value),
  // A scalar list compared whole, as the approver nomination read sends it.
  equals: (value, arg) => JSON.stringify(value) === JSON.stringify(arg),
  lte: (value, arg) => compare(value, arg) <= 0,
  gt: (value, arg) => compare(value, arg) > 0,
  endsWith: (value, arg) => String(value).endsWith(String(arg)),
  startsWith: (value, arg) => String(value).startsWith(String(arg)),
  // A scalar list, as the live grant reads send them; a missing list is empty.
  isEmpty: (value, arg) => (((value as unknown[]) ?? []).length === 0) === arg,
  has: (value, arg) => ((value as unknown[]) ?? []).includes(arg),
};

export function fakeDb() {
  // Ascending, so an id-ordered page and the read census repeat run to run.
  let inserted = 0;
  const nextId = () =>
    `f0000000-0000-4000-8000-${String(++inserted).padStart(12, '0')}`;
  const tables: Record<string, Row[]> = {};
  const rows = (name: string) => (tables[name] ??= []);
  const publicationOf = (version: Row) =>
    rows('school_record_publications').find(
      (p) => p.version_id === version.id,
    ) ?? null;

  const matches = (row: Row, where: Row = {}): boolean =>
    Object.entries(where).every(([key, cond]) => {
      if (cond === undefined) return true;
      if (key === 'OR') return (cond as Row[]).some((c) => matches(row, c));
      // organizationRecordScopeWhere (BM-148) nests its OR under AND.
      if (key === 'AND') return (cond as Row[]).every((c) => matches(row, c));
      if (key === 'publication' && isRow(cond)) {
        const publication = publicationOf(row);
        if ('isNot' in cond) return publication !== null;
        return publication !== null && matches(publication, cond.is as Row);
      }
      const value = row[key];
      if (cond === null) return value === null || value === undefined;
      // A uuid column matches any letter case; a text column does not.
      if (!isRow(cond)) {
        return isUuidColumn(key) && typeof cond === 'string'
          ? value === cond.toLowerCase()
          : value === cond;
      }
      if (Array.isArray(cond.notIn)) return !cond.notIn.includes(value);
      // The one relation predicate read: a staff row's memberships.
      const some = cond.some;
      if (isRow(some)) {
        return rows(key).some(
          (child) => child.staff_id === row.id && matches(child, some),
        );
      }
      return Object.entries(cond).every(([op, arg]) => {
        if (!OPERATORS[op]) throw new Error(`fake db: unsupported ${op}`);
        return OPERATORS[op](value, arg);
      });
    });

  const order = (found: Row[], orderBy: Row | Row[] = []) => {
    const terms = [orderBy].flat().flatMap((o) => Object.entries(o));
    return [...found].sort((a, b) => {
      for (const [key, dir] of terms) {
        const by = compare(a[key], b[key]);
        if (by !== 0) return dir === 'asc' ? by : -by;
      }
      return 0;
    });
  };

  /**
   * SR-AC4 census: how often each `table: predicated fields` read was sent.
   * The counts make one query losing a predicate visible even when another
   * query has the same shape.
   */
  const queries = new Map<string, number>();
  const census = () =>
    [...queries].map(([signature, n]) => `${signature} x${n}`).sort();

  const delegate = (name: string) => {
    const shape = (row: Row, args: Args): Row =>
      args.include?.publication
        ? { ...row, publication: publicationOf(row) }
        : { ...row };
    const note = (args: Args) => {
      const fields = Object.entries(args.where ?? {})
        .filter(([, cond]) => cond !== undefined)
        .map(([field]) => field)
        .sort();
      const signature = `${name}: ${fields.join(' ')}`;
      queries.set(signature, (queries.get(signature) ?? 0) + 1);
    };
    const select = (args: Args = {}) => {
      note(args);
      const seen = new Set<string>();
      const firstOfKind = (r: Row) => {
        if (!args.distinct) return true;
        const key = JSON.stringify(args.distinct.map((column) => r[column]));
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      };
      return order(
        rows(name).filter((r) => matches(r, args.where)),
        args.orderBy,
      )
        .filter(firstOfKind)
        .slice(0, args.take)
        .map((r) => shape(r, args));
    };
    const insert = (args: Args) => {
      const row: Row = {
        id: nextId(),
        deleted_at: null,
        left_at: null,
        ...args.data,
      };
      if (name === 'school_record_versions') row.drafted_at = new Date();
      if (name === 'school_record_publications') row.published_at = new Date();
      for (const key of UNIQUE[name] ?? []) {
        if (rows(name).some((r) => key.every((k) => r[k] === row[k]))) {
          throw new Prisma.PrismaClientKnownRequestError('unique', {
            code: 'P2002',
            clientVersion: 'fake',
          });
        }
      }
      rows(name).push(row);
      return shape(row, args);
    };
    return {
      findMany: (args?: Args) => Promise.resolve(select(args)),
      findFirst: (args?: Args) => Promise.resolve(select(args)[0] ?? null),
      findUnique: (args?: Args) => Promise.resolve(select(args)[0] ?? null),
      count: (args?: Args) => Promise.resolve(select(args).length),
      create: (args: Args) => new Promise((done) => done(insert(args))),
    };
  };

  const delegates = new Map<string, ReturnType<typeof delegate>>();
  const sql: Prisma.Sql[] = [];
  const target: Row = {
    $queryRaw: (query: Prisma.Sql) => {
      sql.push(query);
      return Promise.resolve([]);
    },
  };
  /**
   * All or nothing, as the database is: a throw removes what was inserted.
   * Transactions run one after another, so one rollback cannot remove what
   * another committed.
   */
  let queue: Promise<unknown> = Promise.resolve();
  const transaction = (work: (tx: unknown) => unknown) => {
    const result = queue.then(() => run(work));
    queue = result.catch(() => undefined);
    return result;
  };
  const run = async (work: (tx: unknown) => unknown) => {
    const before = Object.entries(tables).map(
      ([name, held]) => [name, held.length] as const,
    );
    const lengths = new Map(before);
    try {
      return await work(client);
    } catch (error) {
      for (const [name, held] of Object.entries(tables)) {
        held.length = lengths.get(name) ?? 0;
      }
      throw error;
    }
  };
  // A PrismaService that never connects: every read of it answers from here.
  const client = new Proxy(new PrismaService(), {
    get(_, name: string) {
      if (name === '$transaction') return transaction;
      if (name in target) return target[name];
      if (name === 'then') return undefined;
      if (!delegates.has(name)) delegates.set(name, delegate(name));
      return delegates.get(name);
    },
  });
  return { prisma: client, tables, sql, census };
}
