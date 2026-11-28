import { randomUUID } from 'node:crypto';
import { selectHonouringPrisma } from '../common/testing/prisma-select.spec-helper';

/**
 * INV-CONTRACT-023 test support for the alumni and alumni-outcomes
 * response-shape specs: an in-memory Prisma double whose rows look like the
 * rows production returns, so a service that returns a whole row (or spreads
 * one) is judged on the exact columns of its model.
 *
 * A model listed in `columns` gets every scalar column of its
 * `backend/prisma/schema.prisma` model on create (database defaults applied,
 * nullable columns null) and refuses a write to a column it does not have.
 * Any other model stores `{ id, ...data }`. Results honour `select` through
 * the shared `selectHonouringPrisma` wrapper.
 */

type Row = Record<string, unknown>;
type Where = Record<string, unknown>;
interface Args {
  where?: Where;
  take?: number;
  data?: Row | Row[];
  by?: string[];
}
export type ColumnDefaults = Record<string, () => Row>;

const OPERATORS = ['in', 'notIn', 'not', 'gt', 'gte', 'lt', 'lte', 'equals'];

function isPlain(value: unknown): value is Record<string, unknown> {
  return (
    value !== null &&
    typeof value === 'object' &&
    !Array.isArray(value) &&
    !(value instanceof Date)
  );
}

function same(a: unknown, b: unknown): boolean {
  if (a instanceof Date && b instanceof Date)
    return a.getTime() === b.getTime();
  return a === b;
}

function order(a: unknown, b: unknown): number {
  const x = a instanceof Date ? a.getTime() : (a as number);
  const y = b instanceof Date ? b.getTime() : (b as number);
  return x < y ? -1 : x > y ? 1 : 0;
}

function fieldMatches(value: unknown, filter: Record<string, unknown>) {
  if (!Object.keys(filter).some((key) => OPERATORS.includes(key))) return true;
  const checks: Record<string, (operand: unknown) => boolean> = {
    in: (o) => (o as unknown[]).some((item) => same(item, value)),
    notIn: (o) => !(o as unknown[]).some((item) => same(item, value)),
    not: (o) => !same(value, o),
    equals: (o) => same(value, o),
    gt: (o) => value != null && order(value, o) > 0,
    gte: (o) => value != null && order(value, o) >= 0,
    lt: (o) => value != null && order(value, o) < 0,
    lte: (o) => value != null && order(value, o) <= 0,
  };
  return Object.entries(filter).every(
    ([key, operand]) => !checks[key] || checks[key](operand),
  );
}

/** Scalar equality and the common operators; relation filters are not modelled. */
export function rowMatches(row: Row, where: Where | undefined): boolean {
  return Object.entries(where ?? {}).every(([key, filter]) => {
    if (filter === undefined) return true;
    if (key === 'OR')
      return (filter as Where[]).some((w) => rowMatches(row, w));
    if (key === 'AND')
      return (filter as Where[]).every((w) => rowMatches(row, w));
    if (isPlain(filter)) return !(key in row) || fieldMatches(row[key], filter);
    return same(row[key], filter);
  });
}

function applyData(row: Row, data: Row): Row {
  for (const [key, value] of Object.entries(data)) {
    if (value === undefined) continue;
    row[key] =
      isPlain(value) && typeof value.increment === 'number'
        ? (row[key] as number) + value.increment
        : value;
  }
  return row;
}

export interface ShapeDb {
  prisma: never;
  rows(model: string): Row[];
  seed(model: string, row: Row): Row;
}

/** A select-honouring in-memory Prisma double with schema-exact rows for `columns`. */
export function shapeDb(columns: ColumnDefaults = {}): ShapeDb {
  const store = new Map<string, Row[]>();
  const rows = (model: string) => {
    if (!store.has(model)) store.set(model, []);
    return store.get(model) as Row[];
  };
  const build = (model: string, data: Row): Row => {
    const defaults = columns[model];
    if (!defaults) return { id: randomUUID(), ...data };
    const row = defaults();
    for (const key of Object.keys(data)) {
      if (!(key in row)) throw new Error(`${model}.${key} is not a column`);
    }
    return applyData(row, data);
  };
  const seed = (model: string, data: Row) => {
    const row = build(model, data);
    rows(model).push(row);
    return row;
  };
  const delegate = (model: string) => {
    const find = (args?: Args) => {
      const found = rows(model).filter((row) => rowMatches(row, args?.where));
      return args?.take ? found.slice(0, args.take) : found;
    };
    const one = (args: Args) => {
      const row = find(args)[0];
      if (!row) throw new Error(`${model} not found`);
      return row;
    };
    const ops: Record<string, (args: Args) => unknown> = {
      findFirst: (args) => find(args)[0] ?? null,
      findUnique: (args) => find(args)[0] ?? null,
      findFirstOrThrow: one,
      findMany: find,
      count: (args) => find(args).length,
      create: (args) => seed(model, args.data as Row),
      createMany: (args) => {
        const data = args.data as Row[];
        data.forEach((item) => seed(model, item));
        return { count: data.length };
      },
      update: (args) => applyData(one(args), args.data as Row),
      updateMany: (args) => {
        const found = find(args);
        found.forEach((row) => applyData(row, args.data as Row));
        return { count: found.length };
      },
      groupBy: (args) => {
        const by = args.by ?? [];
        const groups = new Map<string, Row & { _count: { _all: number } }>();
        for (const row of find(args)) {
          const key = JSON.stringify(by.map((field) => row[field]));
          const group = groups.get(key) ?? {
            ...Object.fromEntries(by.map((field) => [field, row[field]])),
            _count: { _all: 0 },
          };
          group._count._all += 1;
          groups.set(key, group);
        }
        return [...groups.values()];
      },
    };
    // Prisma delegates are asynchronous: a thrown lookup becomes a rejection.
    return Object.fromEntries(
      Object.entries(ops).map(([name, op]) => [
        name,
        (args: Args = {}) => Promise.resolve().then(() => op(args)),
      ]),
    );
  };
  const delegates = new Map<string, ReturnType<typeof delegate>>();
  const client: object = new Proxy(
    {},
    {
      get(_target, name) {
        if (typeof name !== 'string' || name === 'then') return undefined;
        if (name === '$transaction') {
          // The select wrapper hands `work` a select-honouring view of `client`.
          return (work: (tx: unknown) => unknown) =>
            Promise.resolve().then(() => work(client));
        }
        if (!delegates.has(name)) delegates.set(name, delegate(name));
        return delegates.get(name);
      },
    },
  );
  const prisma = selectHonouringPrisma(client);
  return { prisma: prisma as never, rows, seed };
}

/** An AuditService double: every audit write succeeds. */
export function shapeAudit(): never {
  return { logAwait: jest.fn(() => Promise.resolve()) } as never;
}
