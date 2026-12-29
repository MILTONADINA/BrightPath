import { randomUUID } from 'node:crypto';
import { Prisma } from '@prisma/client';

/**
 * A small in-memory stand-in for the Prisma calls the lifecycle code makes
 * (equality, in, notIn, gt, gte, lte, OR, AND; unique keys raise P2002; a
 * failed transaction is rolled back). The same scenarios also run against the
 * real schema in the repo-contract tests.
 */
export type Row = Record<string, unknown>;
type Where = Record<string, unknown>;

function compare(value: unknown): number | string {
  return value instanceof Date ? value.getTime() : (value as number | string);
}

function matchesValue(actual: unknown, wanted: unknown): boolean {
  if (wanted === null) return actual === null || actual === undefined;
  if (wanted instanceof Date || typeof wanted !== 'object')
    return compare(actual) === compare(wanted);
  return Object.entries(wanted as Where).every(([op, operand]) => {
    if (op === 'in') return (operand as unknown[]).includes(actual);
    if (op === 'notIn') return !(operand as unknown[]).includes(actual);
    if (op === 'not') return !matchesValue(actual, operand);
    if (op === 'has') return (actual as unknown[]).includes(operand);
    if (actual === null || actual === undefined) return false;
    if (op === 'gt') return compare(actual) > compare(operand);
    if (op === 'gte') return compare(actual) >= compare(operand);
    if (op === 'lte') return compare(actual) <= compare(operand);
    throw new Error(`unsupported operator ${op}`);
  });
}

function matches(row: Row, where: Where = {}): boolean {
  return Object.entries(where).every(([key, wanted]) => {
    if (wanted === undefined) return true;
    if (key === 'OR') return (wanted as Where[]).some((w) => matches(row, w));
    if (key === 'AND') return (wanted as Where[]).every((w) => matches(row, w));
    // A compound unique selector: { a_b: { a, b } }.
    if (key.includes('_') && !(key in row) && isPlainObject(wanted)) {
      const parts = Object.keys(wanted as Where);
      if (parts.length > 1 && key === parts.join('_'))
        return matches(row, wanted as Where);
    }
    return matchesValue(row[key], wanted);
  });
}

function isPlainObject(value: unknown): boolean {
  return typeof value === 'object' && value !== null;
}

type Args = {
  where?: Where;
  orderBy?: Where | Where[];
  take?: number;
  skip?: number;
  cursor?: { id: string };
  data?: Row;
};

export function memoryDb(uniques: Record<string, string[][]> = {}) {
  const tables = new Map<string, Row[]>();
  let clock = 0;
  const rowsOf = (name: string): Row[] => {
    if (!tables.has(name)) tables.set(name, []);
    return tables.get(name) as Row[];
  };
  const sorted = (rows: Row[], orderBy?: Where | Where[]): Row[] => {
    const keys = (Array.isArray(orderBy) ? orderBy : [orderBy ?? {}]).flatMap(
      (o) => Object.entries(o),
    );
    return [...rows].sort((a, b) => {
      for (const [key, direction] of keys) {
        const x = compare(a[key]);
        const y = compare(b[key]);
        if (x === y) continue;
        return (x < y ? -1 : 1) * (direction === 'desc' ? -1 : 1);
      }
      return 0;
    });
  };
  const violates = (name: string, row: Row): boolean =>
    [['id'], ...(uniques[name] ?? [])].some(
      (key) =>
        key.every((k) => row[k] !== null && row[k] !== undefined) &&
        rowsOf(name).some((other) =>
          key.every((k) => compare(other[k]) === compare(row[k])),
        ),
    );
  const model = (name: string) => {
    const select = (args: Args): Row[] => {
      let rows = sorted(
        rowsOf(name).filter((r) => matches(r, args.where)),
        args.orderBy,
      );
      if (args.cursor)
        rows = rows.slice(rows.findIndex((r) => r.id === args.cursor?.id));
      return rows
        .slice(args.skip ?? 0, (args.skip ?? 0) + (args.take ?? rows.length))
        .map((r) => ({ ...r }));
    };
    const findMany = (args: Args = {}) => Promise.resolve(select(args));
    const first = (args: Args = {}) => Promise.resolve(select(args)[0] ?? null);
    return {
      findMany,
      findFirst: first,
      findUnique: first,
      create: ({ data }: Args): Promise<Row> => {
        // Strictly increasing, as the database's: ties would hide "newest row".
        clock = Math.max(Date.now(), clock + 1);
        const row: Row = {
          id: randomUUID(),
          created_at: new Date(clock),
          ...data,
        };
        if (violates(name, row))
          return Promise.reject(
            new Prisma.PrismaClientKnownRequestError('unique', {
              code: 'P2002',
              clientVersion: 'memory',
              meta: { target: name },
            }),
          );
        rowsOf(name).push(row);
        return Promise.resolve({ ...row });
      },
      updateMany: ({ where, data }: Args) => {
        const hit = rowsOf(name).filter((r) => matches(r, where));
        for (const row of hit) Object.assign(row, data);
        return Promise.resolve({ count: hit.length });
      },
    };
  };
  const db: Record<string, unknown> = new Proxy(
    {},
    {
      get: (_t, name: string) => {
        if (name === 'then') return undefined;
        if (name === '$transaction')
          return async (work: (tx: unknown) => Promise<unknown>) => {
            const before = new Map(
              [...tables].map(([k, v]) => [k, v.map((r) => ({ ...r }))]),
            );
            try {
              return await work(db);
            } catch (error) {
              tables.clear();
              for (const [k, v] of before) tables.set(k, v);
              throw error;
            }
          };
        return model(name);
      },
    },
  );
  return { db, rowsOf };
}
