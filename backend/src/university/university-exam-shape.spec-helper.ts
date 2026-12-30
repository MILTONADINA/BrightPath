import { readFileSync } from 'fs';
import { join } from 'path';
import type { Type } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { selectHonouringPrisma } from '../common/testing/prisma-select.spec-helper';
import { responseShapeMismatches } from '../common/testing/response-shape.spec-helper';
import { universityTestContext } from './university-test-context.spec-helper';

/**
 * Test support for the university examination response-shape specs
 * (INV-CONTRACT-023). Most examination commands return the whole Prisma row
 * they create or read, so the fixture row must have exactly the columns the
 * real client returns: `examRow` builds it from the model's columns in
 * `backend/prisma/schema.prisma` (uuid, integer, boolean, Decimal, Date/Time/
 * Timestamptz, lists, nullability), never from a hand-written literal.
 *
 * `examShapeWorld` is a small in-memory Prisma double (where/orderBy/take/
 * distinct, create/createMany/updateMany/deleteMany, count/aggregate/groupBy,
 * `$transaction`) wrapped by the shared `selectHonouringPrisma`, so a `select`
 * narrows a row exactly as the real client does. With `nulls: true` every
 * nullable column a test does not set is stored as `null`, so each spec runs
 * once with nullable columns filled and once with them empty.
 */

type Row = Record<string, unknown>;
type Where = Record<string, unknown>;
type OrderBy =
  Record<string, 'asc' | 'desc'> | Record<string, 'asc' | 'desc'>[];

interface Column {
  name: string;
  type: string;
  optional: boolean;
  list: boolean;
  native: string | null;
}

interface FindArgs {
  where?: Where;
  orderBy?: OrderBy;
  take?: number;
  distinct?: string[];
}

const SCALARS = new Set([
  'String',
  'Int',
  'Boolean',
  'DateTime',
  'Decimal',
  'Json',
  'BigInt',
  'Float',
]);

let schemaText: string | undefined;
const columnCache = new Map<string, Column[]>();

function schema(): string {
  schemaText ??= readFileSync(
    join(__dirname, '..', '..', 'prisma', 'schema.prisma'),
    'utf8',
  );
  return schemaText;
}

/** The scalar columns of a Prisma model, read from schema.prisma. */
export function modelColumns(model: string): Column[] {
  const cached = columnCache.get(model);
  if (cached) return cached;
  const block = new RegExp(`^model ${model} \\{\\n([\\s\\S]*?)^\\}`, 'm').exec(
    schema(),
  );
  if (!block) throw new Error(`unknown Prisma model ${model}`);
  const columns: Column[] = [];
  for (const raw of block[1].split('\n')) {
    const line = raw.trim();
    if (!line || line.startsWith('@@') || line.startsWith('//')) continue;
    const [name, declared] = line.split(/\s+/);
    const base = declared.replace(/[?[\]]/g, '');
    if (!SCALARS.has(base)) continue;
    columns.push({
      name,
      type: base,
      optional: declared.endsWith('?'),
      list: declared.endsWith('[]'),
      native: /@db\.(\w+)/.exec(line)?.[1] ?? null,
    });
  }
  columnCache.set(model, columns);
  return columns;
}

let sequence = 0;

/** A fresh, valid uuid for fixtures. */
export function shapeUuid(): string {
  sequence += 1;
  return `00000000-0000-4000-8000-${sequence.toString(16).padStart(12, '0')}`;
}

function sample(column: Column): unknown {
  switch (column.type) {
    case 'String':
      return column.native === 'Uuid' ? shapeUuid() : `${column.name}-value`;
    case 'Int':
      return 3;
    case 'Float':
      return 1.5;
    case 'BigInt':
      return BigInt(1);
    case 'Boolean':
      return true;
    case 'Decimal':
      return new Prisma.Decimal('72.50');
    case 'Json':
      return {};
    default:
      if (column.native === 'Date') return new Date('2026-03-02T00:00:00.000Z');
      if (column.native === 'Time') return new Date('1970-01-01T09:00:00.000Z');
      return new Date('2026-03-02T08:30:00.000Z');
  }
}

/**
 * A whole row of `model` as Prisma returns it: every scalar column, the given
 * values first, then (with `nulls`) `null` for each unset nullable column, and
 * otherwise a value of the column's type.
 */
export function examRow(model: string, values: Row = {}, nulls = false): Row {
  const row: Row = {};
  for (const column of modelColumns(model)) {
    if (column.name in values)
      row[column.name] = stored(column, values[column.name]);
    else if (nulls && column.optional) row[column.name] = null;
    else row[column.name] = column.list ? [sample(column)] : sample(column);
  }
  return row;
}

/** What Prisma hands back for a written value: a Decimal or a Date, not the input string. */
function stored(column: Column, value: unknown): unknown {
  if (value === null || value === undefined) return value ?? null;
  if (
    column.type === 'Decimal' &&
    (typeof value === 'string' || typeof value === 'number')
  ) {
    return new Prisma.Decimal(value);
  }
  if (column.type === 'DateTime' && typeof value === 'string') {
    return new Date(value);
  }
  return value;
}

function same(a: unknown, b: unknown): boolean {
  if (a instanceof Date && b instanceof Date)
    return a.getTime() === b.getTime();
  return (a ?? null) === (b ?? null);
}

function compare(a: unknown, b: unknown): number {
  const x = a instanceof Date ? a.getTime() : a;
  const y = b instanceof Date ? b.getTime() : b;
  if (x === y) return 0;
  if (x === null || x === undefined) return -1;
  if (y === null || y === undefined) return 1;
  return (x as number) < (y as number) ? -1 : 1;
}

function fieldMatches(value: unknown, condition: unknown): boolean {
  if (
    condition === null ||
    typeof condition !== 'object' ||
    condition instanceof Date
  ) {
    return same(value, condition);
  }
  const ops = condition as Record<string, unknown>;
  if ('equals' in ops && !same(value, ops.equals)) return false;
  if ('in' in ops && !(ops.in as unknown[]).some((v) => same(value, v)))
    return false;
  if ('notIn' in ops && (ops.notIn as unknown[]).some((v) => same(value, v)))
    return false;
  if ('not' in ops && same(value, ops.not)) return false;
  if ('gt' in ops && !(compare(value, ops.gt) > 0)) return false;
  if ('gte' in ops && !(compare(value, ops.gte) >= 0)) return false;
  if ('lt' in ops && !(compare(value, ops.lt) < 0)) return false;
  if ('lte' in ops && !(compare(value, ops.lte) <= 0)) return false;
  return true;
}

function matches(row: Row, where: Where | undefined): boolean {
  return Object.entries(where ?? {}).every(([key, condition]) => {
    if (key === 'OR')
      return (condition as Where[]).some((w) => matches(row, w));
    if (key === 'AND')
      return (condition as Where[]).every((w) => matches(row, w));
    return fieldMatches(row[key], condition);
  });
}

/** One in-memory Prisma model delegate. */
export class ExamShapeTable {
  readonly rows: Row[] = [];

  constructor(
    private readonly model: string,
    private readonly nulls: boolean,
  ) {}

  insert(values: Row): Row {
    const row = examRow(this.model, values, this.nulls);
    this.rows.push(row);
    return { ...row };
  }

  private find(args: FindArgs = {}): Row[] {
    let hits = this.rows.filter((row) => matches(row, args.where));
    const order = [args.orderBy ?? []].flat();
    hits.sort((a, b) => {
      for (const clause of order) {
        for (const [key, direction] of Object.entries(clause)) {
          const result = compare(a[key], b[key]);
          if (result !== 0) return direction === 'desc' ? -result : result;
        }
      }
      return 0;
    });
    if (args.distinct) {
      const seen = new Set<string>();
      hits = hits.filter((row) => {
        const key = JSON.stringify(args.distinct?.map((k) => row[k]));
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
    }
    return hits.slice(0, args.take ?? hits.length).map((row) => ({ ...row }));
  }

  findFirst = jest.fn((args?: FindArgs) =>
    Promise.resolve(this.find(args)[0] ?? null),
  );
  findMany = jest.fn((args?: FindArgs) => Promise.resolve(this.find(args)));
  count = jest.fn((args?: FindArgs) =>
    Promise.resolve(this.rows.filter((r) => matches(r, args?.where)).length),
  );
  create = jest.fn((args: { data: Row }) =>
    Promise.resolve(this.insert(args.data)),
  );
  createMany = jest.fn((args: { data: Row[] }) => {
    args.data.forEach((data) => this.insert(data));
    return Promise.resolve({ count: args.data.length });
  });
  updateMany = jest.fn((args: { where?: Where; data: Row }) => {
    const hits = this.rows.filter((row) => matches(row, args.where));
    hits.forEach((row) => Object.assign(row, args.data));
    return Promise.resolve({ count: hits.length });
  });
  deleteMany = jest.fn((args: { where?: Where }) => {
    const kept = this.rows.filter((row) => !matches(row, args.where));
    const count = this.rows.length - kept.length;
    this.rows.splice(0, this.rows.length, ...kept);
    return Promise.resolve({ count });
  });
  aggregate = jest.fn((args: { where?: Where; _max: Record<string, true> }) => {
    const hits = this.rows.filter((row) => matches(row, args.where));
    const max = Object.fromEntries(
      Object.keys(args._max).map((key) => [
        key,
        hits
          .map((row) => row[key])
          .sort(compare)
          .at(-1) ?? null,
      ]),
    );
    return Promise.resolve({ _max: max });
  });
  groupBy = jest.fn((args: { by: string[]; where?: Where }) => {
    const groups = new Map<string, { key: Row; count: number }>();
    for (const row of this.rows.filter((r) => matches(r, args.where))) {
      const key = Object.fromEntries(args.by.map((k) => [k, row[k]]));
      const id = JSON.stringify(key);
      const group = groups.get(id) ?? { key, count: 0 };
      group.count += 1;
      groups.set(id, group);
    }
    return Promise.resolve(
      [...groups.values()].map((g) => ({
        ...g.key,
        _count: { _all: g.count },
      })),
    );
  });
}

/**
 * The `id` of a service result. Several services type their replay branch by
 * the narrow fields they compare, so TypeScript does not see the `id` the
 * whole row carries at runtime; read it without widening the result type.
 */
export function idOf(value: unknown): string {
  const id: unknown =
    value !== null && typeof value === 'object'
      ? (value as { id?: unknown }).id
      : undefined;
  if (typeof id !== 'string') throw new Error('result has no string id');
  return id;
}

export const SHAPE_TENANT = shapeUuid();
export const SHAPE_USER = shapeUuid();

/** An in-memory, select-honouring Prisma world for one shape spec run. */
export function examShapeWorld(nulls = false) {
  const tables = new Map<string, ExamShapeTable>();
  const table = (model: string): ExamShapeTable => {
    let found = tables.get(model);
    if (!found) {
      modelColumns(model);
      found = new ExamShapeTable(model, nulls);
      tables.set(model, found);
    }
    return found;
  };
  const isModel = (name: string) =>
    new RegExp(`^model ${name} \\{`, 'm').test(schema());
  const client: object = new Proxy(
    {},
    {
      get(_target, name) {
        if (name === '$transaction') {
          return (work: unknown) =>
            typeof work === 'function'
              ? (work as (tx: object) => unknown)(client)
              : Promise.all(work as Promise<unknown>[]);
        }
        if (typeof name !== 'string' || !isModel(name)) return undefined;
        return table(name);
      },
    },
  );
  const seed = (model: string, values: Row = {}) =>
    table(model).insert(values) as Row & { id: string };
  seed('tenants', { id: SHAPE_TENANT, timezone: 'Africa/Nairobi' });
  return {
    nulls,
    table,
    seed,
    prisma: selectHonouringPrisma(client) as never,
    context: universityTestContext(SHAPE_TENANT, SHAPE_USER),
  };
}

export type ExamShapeWorld = ReturnType<typeof examShapeWorld>;

/** Run a shape spec with nullable columns filled, then with them `null`. */
export const NULLABILITY_MODES: Array<[string, boolean]> = [
  ['nullable columns filled', false],
  ['nullable columns null', true],
];

/**
 * The array counterpart of `routeResponseMismatches`: the handler must
 * publish `type: [Item]` for its 2xx, and every element of `value` must have
 * exactly Item's shape. An empty array proves nothing, so it is refused.
 */
export function routeArrayMismatches(
  controller: Type<unknown>,
  handler: string,
  value: unknown,
): string[] {
  const method: unknown = (controller.prototype as Record<string, unknown>)[
    handler
  ];
  const responses = (
    typeof method === 'function'
      ? Reflect.getMetadata('swagger/apiResponse', method)
      : undefined
  ) as Record<string, { type?: unknown; isArray?: boolean }> | undefined;
  const typed = Object.entries(responses ?? {}).filter(
    ([status, response]) =>
      /^2\d\d$/.test(status) &&
      response.isArray === true &&
      typeof response.type === 'function',
  );
  if (typed.length !== 1) {
    throw new Error(
      `${controller.name}.${handler} publishes ${typed.length} typed 2xx array responses`,
    );
  }
  const item = typed[0][1].type as Type<unknown>;
  if (!Array.isArray(value)) return ['$: expected an array'];
  if (value.length === 0) return ['$: empty array proves no item shape'];
  return value.flatMap((element, index) =>
    responseShapeMismatches(item, element).map((problem) =>
      problem.replace(/^\$/, `$[${index}]`),
    ),
  );
}
