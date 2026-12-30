import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Prisma } from '@prisma/client';
import { matches, type Row } from '../common/testing/in-memory-where';
import { selectHonouringPrisma } from '../common/testing/prisma-select.spec-helper';

/**
 * Test support for the staff response-shape specs (INV-CONTRACT-023): an
 * in-memory Prisma whose rows carry EXACTLY the scalar columns of the model in
 * `backend/prisma/schema.prisma`, so a service that returns a stored row is
 * judged on the column set production returns, not on a hand-written fixture.
 *
 * - `create` fills every column: the given data, a typed value for a required
 *   column the caller left to its default, and `null` for an omitted nullable
 *   column (as the database does). Keys that are not columns are dropped.
 * - Reads filter with the shared `matches` (unmodelled operators throw; a
 *   top-level `NOT` and range comparisons are evaluated here), honour
 *   `orderBy`, `skip` and `take`, and return the columns only. `select` is
 *   honoured by `selectHonouringPrisma`.
 * - Seeded rows may carry relation objects (for relation filters such as
 *   `users: { is: { tenant_id } }`); they are never returned.
 */

interface Column {
  name: string;
  type: string;
  nullable: boolean;
  list: boolean;
  /** A literal `@default(...)` (string, number or boolean), as the database fills it. */
  fallback?: unknown;
}

const SCALARS = new Set([
  'String',
  'Int',
  'Float',
  'Boolean',
  'DateTime',
  'Decimal',
  'Json',
  'BigInt',
]);

const SCHEMA = readFileSync(
  join(__dirname, '../../prisma/schema.prisma'),
  'utf8',
);

const ENUMS = new Map(
  [...SCHEMA.matchAll(/^enum (\w+) \{([\s\S]*?)^\}/gm)].map((m) => [
    m[1],
    [...m[2].matchAll(/^\s+(\w+)/gm)].map((v) => v[1]),
  ]),
);

const COLUMNS = new Map<string, Column[]>();

function literalDefault(type: string, line: string): unknown {
  const text = /@default\("([^"]*)"\)/.exec(line);
  if (text) return text[1];
  const bare = /@default\((-?\d+(?:\.\d+)?|true|false|[A-Z_]+)\)/.exec(line);
  if (!bare) return undefined;
  if (bare[1] === 'true' || bare[1] === 'false') return bare[1] === 'true';
  if (ENUMS.has(type)) return bare[1];
  if (type === 'Decimal') return new Prisma.Decimal(bare[1]);
  return /^-?\d/.test(bare[1]) ? Number(bare[1]) : undefined;
}

/** The scalar columns of `model`, read from the Prisma schema. */
export function prismaColumns(model: string): Column[] {
  const cached = COLUMNS.get(model);
  if (cached) return cached;
  const block = new RegExp(`^model ${model} \\{([\\s\\S]*?)^\\}`, 'm').exec(
    SCHEMA,
  );
  if (!block) throw new Error(`unknown Prisma model ${model}`);
  const columns: Column[] = [];
  for (const line of block[1].split('\n')) {
    const field = /^\s+(\w+)\s+(\w+)(\[\])?(\?)?/.exec(line);
    if (!field) continue;
    const [, name, type, list, optional] = field;
    if (!SCALARS.has(type) && !ENUMS.has(type)) continue;
    columns.push({
      name,
      type,
      nullable: !!optional,
      list: !!list,
      fallback: literalDefault(type, line),
    });
  }
  COLUMNS.set(model, columns);
  return columns;
}

export const ROW_AT = new Date('2026-03-02T08:00:00.000Z');

let sequence = 0;

/** A fresh uuid-shaped id for a created row. */
export function rowId(): string {
  sequence += 1;
  return `00000000-0000-4000-8000-${sequence.toString(16).padStart(12, '0')}`;
}

function typedValue(column: Column): unknown {
  if (column.fallback !== undefined) return column.fallback;
  if (column.list) return [];
  switch (column.type) {
    case 'Int':
      return 1;
    case 'Float':
      return 1.5;
    case 'Boolean':
      return false;
    case 'DateTime':
      return ROW_AT;
    case 'Decimal':
      return new Prisma.Decimal('1.50');
    case 'Json':
      return {};
    case 'BigInt':
      return BigInt(1);
    case 'String':
      return rowId();
    default:
      return ENUMS.get(column.type)?.[0];
  }
}

/**
 * The full row Prisma returns for `model`: `data` over a typed value for each
 * required column; an omitted nullable column is `null`, or a typed value
 * when `fillNullable` (to prove the non-null branch of every nullable column).
 */
export function prismaRow(
  model: string,
  data: Row = {},
  fillNullable = false,
): Row {
  const row: Row = {};
  for (const column of prismaColumns(model)) {
    if (column.name in data && data[column.name] !== undefined) {
      row[column.name] = data[column.name];
    } else if (column.nullable && !fillNullable) {
      row[column.name] = null;
    } else {
      row[column.name] = typedValue(column);
    }
  }
  return row;
}

function columnsOnly(model: string, row: Row): Row {
  return Object.fromEntries(
    prismaColumns(model).map((c) => [c.name, row[c.name] ?? null]),
  );
}

const RANGE = ['lt', 'lte', 'gt'] as const;

/**
 * `matches` refuses operators it does not model. A top-level `NOT` and
 * top-level `lt`/`lte`/`gt` comparisons (`effective_from: { lte: day }`) are
 * evaluated here instead; the rest of the WHERE still goes through `matches`.
 */
function where(row: Row, filter: Row = {}): boolean {
  const rest: Row = {};
  for (const [key, cond] of Object.entries(filter)) {
    if (key === 'NOT') {
      if (where(row, cond as Row)) return false;
      continue;
    }
    const ops =
      cond !== null && typeof cond === 'object' && !(cond instanceof Date)
        ? Object.keys(cond)
        : [];
    if (ops.length === 0 || !ops.every((op) => RANGE.some((r) => r === op))) {
      rest[key] = cond;
      continue;
    }
    const value = row[key] as Date | number | string | null;
    if (value === null || value === undefined) return false;
    for (const [op, bound] of Object.entries(cond as Row)) {
      const b = bound as Date | number | string;
      if (op === 'lt' && !(value < b)) return false;
      if (op === 'lte' && !(value <= b)) return false;
      if (op === 'gt' && !(value > b)) return false;
    }
  }
  return matches(row, rest);
}

type Order = Record<string, 'asc' | 'desc'>;

function ordered(rows: Row[], orderBy?: Order | Order[]): Row[] {
  const keys = (Array.isArray(orderBy) ? orderBy : orderBy ? [orderBy] : [])
    .flatMap((o) => Object.entries(o))
    .filter(([, dir]) => dir === 'asc' || dir === 'desc');
  return [...rows].sort((a, b) => {
    for (const [key, dir] of keys) {
      const x = a[key] as string | number | Date;
      const y = b[key] as string | number | Date;
      if (x < y) return dir === 'asc' ? -1 : 1;
      if (x > y) return dir === 'asc' ? 1 : -1;
    }
    return 0;
  });
}

interface FindArgs {
  where?: Row;
  orderBy?: Order | Order[];
  skip?: number;
  take?: number;
}

export class StaffMemoryDb {
  readonly tables = new Map<string, Row[]>();

  rows(model: string): Row[] {
    const rows = this.tables.get(model) ?? [];
    this.tables.set(model, rows);
    return rows;
  }

  /** Seed a stored row (columns filled as `prismaRow`), keeping relation objects. */
  seed(model: string, data: Row, fillNullable = false): Row {
    const relations = Object.fromEntries(
      Object.entries(data).filter(
        ([key]) => !prismaColumns(model).some((c) => c.name === key),
      ),
    );
    const row = { ...prismaRow(model, data, fillNullable), ...relations };
    this.rows(model).push(row);
    return columnsOnly(model, row);
  }

  private find(model: string, args: FindArgs = {}): Row[] {
    const hits = this.rows(model).filter((r) => where(r, args.where));
    const page = ordered(hits, args.orderBy).slice(args.skip ?? 0);
    return (args.take === undefined ? page : page.slice(0, args.take)).map(
      (r) => columnsOnly(model, r),
    );
  }

  private delegate(model: string) {
    return {
      findFirst: (args?: FindArgs) =>
        Promise.resolve(this.find(model, args)[0] ?? null),
      findUnique: (args?: FindArgs) =>
        Promise.resolve(this.find(model, args)[0] ?? null),
      findMany: (args?: FindArgs) => Promise.resolve(this.find(model, args)),
      count: (args?: FindArgs) =>
        Promise.resolve(this.find(model, { where: args?.where }).length),
      create: ({ data }: { data: Row }) =>
        Promise.resolve(
          this.seed(model, {
            id: rowId(),
            created_at: new Date(ROW_AT),
            ...data,
          }),
        ),
      createMany: ({ data }: { data: Row[] }) => {
        for (const item of data) this.seed(model, { id: rowId(), ...item });
        return Promise.resolve({ count: data.length });
      },
      updateMany: ({ where: filter, data }: { where: Row; data: Row }) => {
        const hits = this.rows(model).filter((r) => where(r, filter));
        for (const row of hits) Object.assign(row, data);
        return Promise.resolve({ count: hits.length });
      },
    };
  }

  /** A Prisma-shaped client over these tables that honours `select`. */
  client(): never {
    const delegates = new Map<string, object>();
    const raw: Record<string, unknown> = new Proxy(
      {},
      {
        get: (_target, name) => {
          if (name === '$transaction') {
            return (run: (tx: unknown) => unknown) => run(raw);
          }
          if (name === '$executeRaw') return () => Promise.resolve(1);
          if (typeof name !== 'string' || name.startsWith('$'))
            return undefined;
          if (name === 'then') return undefined;
          const known = delegates.get(name) ?? this.delegate(name);
          delegates.set(name, known);
          return known;
        },
      },
    );
    return selectHonouringPrisma(raw) as never;
  }
}

export const TENANT = '11111111-1111-4111-8111-111111111111';
export const ORG = '22222222-2222-4222-8222-222222222222';
export const ACTOR = '44444444-4444-4444-8444-444444444444';

/** A staff row visible through `staffTenantRelationWhere` (users/profiles proofs). */
export function seedStaff(db: StaffMemoryDb, data: Row = {}): Row {
  return db.seed('staff', {
    tenant_id: TENANT,
    organization_id: ORG,
    deleted_at: null,
    profile_id: null,
    users: { tenant_id: TENANT },
    ...data,
  });
}
