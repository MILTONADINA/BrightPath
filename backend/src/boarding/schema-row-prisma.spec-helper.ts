import { createHash } from 'crypto';
import { readFileSync } from 'fs';
import { join } from 'path';
import { Prisma } from '@prisma/client';
import { selectHonouringPrisma } from '../common/testing/prisma-select.spec-helper';

/**
 * INV-CONTRACT-023 test support for the boarding and library response-shape
 * specs. A whole-row response (a service that returns what `create` or
 * `findFirst` returned) must be judged against every column the model really
 * has, so the rows here are generated from `backend/prisma/schema.prisma`, not
 * typed by hand: each scalar column of the model, with a value of its Prisma
 * runtime type (Date, Prisma.Decimal, number, boolean, string, JSON).
 *
 * Mode `filled` gives every optional column a value; mode `nulls` makes every
 * optional column null, so one spec covers both sides of each nullability.
 *
 * `schemaPrismaFake` is an in-memory Prisma double built on those rows. Reads
 * return a whole row unless a value is queued for `model.method`; `create`
 * returns the whole row overlaid with the written data (as Prisma does); the
 * client is wrapped by `selectHonouringPrisma`, so a `select` returns only the
 * selected columns, as production does.
 */

export type RowMode = 'filled' | 'nulls';
export type Row = Record<string, unknown>;

export const SHAPE_TENANT = '0f0e0d0c-0b0a-4908-8706-050403020100';
export const SHAPE_ORG = '1f1e1d1c-1b1a-4918-9716-151413121110';
export const SHAPE_NOW = new Date('2026-01-15T08:30:00.000Z');
export const SHAPE_DAY = new Date('2026-01-15T00:00:00.000Z');

interface ColumnSpec {
  name: string;
  type: string;
  optional: boolean;
  list: boolean;
  native: string;
}

const SCALARS = new Set([
  'String',
  'Int',
  'BigInt',
  'Float',
  'Boolean',
  'DateTime',
  'Decimal',
  'Json',
]);

let parsed: Map<string, ColumnSpec[]> | undefined;

function models(): Map<string, ColumnSpec[]> {
  if (parsed) return parsed;
  const text = readFileSync(
    join(__dirname, '..', '..', 'prisma', 'schema.prisma'),
    'utf8',
  );
  const enums = new Set(
    [...text.matchAll(/^enum\s+(\w+)\s*\{/gm)].map((match) => match[1]),
  );
  parsed = new Map();
  for (const block of text.matchAll(/^model\s+(\w+)\s*\{([\s\S]*?)^\}/gm)) {
    const columns: ColumnSpec[] = [];
    for (const raw of block[2].split('\n')) {
      const line = raw.trim();
      if (!line || line.startsWith('//') || line.startsWith('@@')) continue;
      const field = /^(\w+)\s+(\w+)(\?|\[\])?(.*)$/.exec(line);
      if (!field) continue;
      const [, name, type, modifier, rest] = field;
      if (!SCALARS.has(type) && !enums.has(type)) continue;
      columns.push({
        name,
        type: enums.has(type) ? 'String' : type,
        optional: modifier === '?',
        list: modifier === '[]',
        native: /@db\.(\w+)/.exec(rest)?.[1] ?? '',
      });
    }
    parsed.set(block[1], columns);
  }
  return parsed;
}

/** A stable uuid per label, so foreign keys of one name agree across models. */
export function shapeUuid(label: string): string {
  const hex = createHash('sha256').update(label).digest('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

function scalarValue(model: string, column: ColumnSpec): unknown {
  if (column.name === 'tenant_id') return SHAPE_TENANT;
  if (column.name === 'organization_id') return SHAPE_ORG;
  switch (column.type) {
    case 'String':
      if (column.native === 'Uuid') {
        return shapeUuid(column.name === 'id' ? `${model}.id` : column.name);
      }
      return `${column.name}-value`;
    case 'Int':
      return 1;
    case 'Float':
      return 1.5;
    case 'BigInt':
      return 1;
    case 'Boolean':
      return true;
    case 'DateTime':
      return new Date(
        (column.native === 'Date' ? SHAPE_DAY : SHAPE_NOW).getTime(),
      );
    case 'Decimal':
      return new Prisma.Decimal('12.5');
    default:
      return {};
  }
}

/**
 * Written data as Prisma returns it: a DateTime column written as a string
 * reads back as a Date, a Decimal column as a Prisma.Decimal.
 */
function asStored(model: string, data: Row): Row {
  const columns = new Map(
    (models().get(model) ?? []).map((column) => [column.name, column]),
  );
  const stored: Row = {};
  for (const [name, value] of Object.entries(data)) {
    const type = columns.get(name)?.type;
    if (type === 'DateTime' && typeof value === 'string') {
      stored[name] = new Date(value);
    } else if (
      type === 'Decimal' &&
      (typeof value === 'string' || typeof value === 'number')
    ) {
      stored[name] = new Prisma.Decimal(value);
    } else {
      stored[name] = value;
    }
  }
  return stored;
}

/** Every scalar column of `model` with a runtime value, overlaid with `overrides`. */
export function schemaRow(
  model: string,
  mode: RowMode,
  overrides: Row = {},
): Row {
  const columns = models().get(model);
  if (!columns) throw new Error(`No model ${model} in schema.prisma`);
  const row: Row = {};
  for (const column of columns) {
    const value = scalarValue(model, column);
    row[column.name] = column.list
      ? [value]
      : column.optional && mode === 'nulls'
        ? null
        : value;
  }
  return { ...row, ...overrides };
}

/** A queued result, or a function of the call's args that returns it. */
type Queued = unknown;

export interface SchemaPrismaFake {
  /** The select-honouring client to pass to the code under test. */
  client: never;
  /** Rows created per model, in order. */
  created: Record<string, Row[]>;
  /** Queue the next results of `model.method` (or `$queryRaw`); a function is called with the args. */
  queue(key: string, ...values: Queued[]): void;
  /** The result of `model.method` whenever nothing is queued for it. */
  respond(key: string, value: Queued): void;
}

const READS = new Set([
  'findFirst',
  'findUnique',
  'findFirstOrThrow',
  'findUniqueOrThrow',
]);

/** An in-memory Prisma double whose rows come from schema.prisma (see file header). */
export function schemaPrismaFake(mode: RowMode): SchemaPrismaFake {
  const queues = new Map<string, Queued[]>();
  const standing = new Map<string, Queued>();
  const created: Record<string, Row[]> = {};
  const resolve = (value: Queued, args: unknown) =>
    typeof value === 'function'
      ? (value as (a: unknown) => unknown)(args)
      : value;
  const take = (key: string, args: unknown, fallback: () => unknown) => {
    const pending = queues.get(key);
    if (pending && pending.length > 0) return resolve(pending.shift(), args);
    if (standing.has(key)) return resolve(standing.get(key), args);
    return fallback();
  };
  const delegate = (model: string) => {
    const call =
      (method: string) =>
      (args: { data?: unknown; create?: unknown } = {}) => {
        const key = `${model}.${method}`;
        if (READS.has(method)) {
          return Promise.resolve(take(key, args, () => schemaRow(model, mode)));
        }
        if (method === 'findMany' || method === 'groupBy') {
          return Promise.resolve(take(key, args, () => []));
        }
        if (method === 'count')
          return Promise.resolve(take(key, args, () => 0));
        if (method === 'create' || method === 'upsert') {
          const data = (method === 'create' ? args.data : args.create) as Row;
          const row = { ...schemaRow(model, mode), ...asStored(model, data) };
          (created[model] ??= []).push(row);
          return Promise.resolve(take(key, args, () => row));
        }
        if (method === 'createMany') {
          const rows = Array.isArray(args.data) ? args.data : [args.data];
          return Promise.resolve({ count: rows.length });
        }
        if (method === 'update') {
          return Promise.resolve(
            take(key, args, () => ({
              ...schemaRow(model, mode),
              ...asStored(model, args.data as Row),
            })),
          );
        }
        return Promise.resolve(take(key, args, () => ({ count: 1 })));
      };
    return new Proxy(
      {},
      {
        get: (_target, method) =>
          typeof method === 'string' ? call(method) : undefined,
      },
    );
  };
  const delegates = new Map<string, object>();
  const raw: Row = {
    $transaction: (work: unknown) =>
      typeof work === 'function'
        ? (work as (tx: unknown) => unknown)(fake)
        : Promise.all(work as unknown[]),
    $queryRaw: () =>
      Promise.resolve(
        take('$queryRaw', undefined, () => [
          {
            id: shapeUuid('locked'),
            dormitory_id: shapeUuid('dormitory_id'),
            organization_id: SHAPE_ORG,
          },
        ]),
      ),
    $executeRaw: () => Promise.resolve(take('$executeRaw', undefined, () => 1)),
  };
  const fake = new Proxy(raw, {
    get: (target, name) => {
      if (typeof name !== 'string' || name === 'then') return undefined;
      if (name in target) return target[name];
      if (!delegates.has(name)) delegates.set(name, delegate(name));
      return delegates.get(name);
    },
  });
  const client: object = selectHonouringPrisma(fake);
  return {
    client: client as never,
    created,
    queue: (key, ...values) => {
      queues.set(key, [...(queues.get(key) ?? []), ...values]);
    },
    respond: (key, value) => {
      standing.set(key, value);
    },
  };
}

/** Run `scenario` once per row mode and return every mismatch it collected. */
export async function forEachRowMode(
  scenario: (mode: RowMode) => Promise<string[]>,
): Promise<string[]> {
  const problems: string[] = [];
  for (const mode of ['filled', 'nulls'] as const) {
    for (const problem of await scenario(mode))
      problems.push(`${mode} ${problem}`);
  }
  return problems;
}
