import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Prisma } from '@prisma/client';

/**
 * INV-CONTRACT-023 test support for the asset, maintenance and finance
 * response-shape specs (WP-07). Many of these services return the whole stored
 * Prisma row (no `select`), so a proof is only as good as the row its fake
 * returns. `modelRow` builds that row from `backend/prisma/schema.prisma`
 * itself: every scalar column of the model, with the JS value the Prisma
 * client returns for its type (`Date` for DateTime/@db.Date, `Prisma.Decimal`
 * for Decimal, `bigint` for BigInt), `null` for an unset nullable column. A
 * value for a key that is not a column of the model throws, so a fake cannot
 * invent a field the database does not have.
 */

export const NOW = new Date('2026-06-15T10:00:00.000Z');

/** A deterministic v4-shaped uuid, so `format: 'uuid'` is really checked. */
export function uuid(n: number): string {
  return `00000000-0000-4000-8000-${n.toString(16).padStart(12, '0')}`;
}

interface Column {
  name: string;
  type: string;
  optional: boolean;
  list: boolean;
  dateOnly: boolean;
  uuid: boolean;
}

const SCHEMA = readFileSync(
  resolve(__dirname, '../../prisma/schema.prisma'),
  'utf8',
);

function blocks(kind: 'model' | 'enum'): Map<string, string> {
  const found = new Map<string, string>();
  const pattern = new RegExp(`^${kind} (\\w+) \\{\\n([\\s\\S]*?)^\\}`, 'gm');
  for (const match of SCHEMA.matchAll(pattern)) found.set(match[1], match[2]);
  return found;
}

const MODELS = blocks('model');
const ENUMS = blocks('enum');

function enumValues(name: string): string[] {
  return (ENUMS.get(name) ?? '')
    .split('\n')
    .map((line) => line.trim().split(/\s+/)[0])
    .filter((word) => word && !word.startsWith('//') && !word.startsWith('@'));
}

/** The scalar (non-relation) columns of a Prisma model. */
export function modelColumns(model: string): Column[] {
  const body = MODELS.get(model);
  if (body === undefined) throw new Error(`Unknown Prisma model ${model}`);
  const columns: Column[] = [];
  for (const raw of body.split('\n')) {
    const line = raw.trim();
    if (!line || line.startsWith('//') || line.startsWith('@@')) continue;
    const [name, declared, ...rest] = line.split(/\s+/);
    if (!declared) continue;
    const base = declared.replace(/[?[\]]/g, '');
    if (MODELS.has(base)) continue;
    const attributes = rest.join(' ');
    columns.push({
      name,
      type: base,
      optional: declared.endsWith('?'),
      list: declared.endsWith('[]'),
      dateOnly:
        attributes.includes('@db.Date') &&
        !attributes.includes('@db.Timestamp'),
      uuid: attributes.includes('@db.Uuid'),
    });
  }
  return columns;
}

function sampleValue(column: Column, index: number): unknown {
  if (column.list) return [`${column.name}-1`];
  switch (column.type) {
    case 'String':
      return column.uuid ? uuid(0x100 + index) : `${column.name}-value`;
    case 'Int':
      return 1 + index;
    case 'BigInt':
      return BigInt(1000 + index);
    case 'Float':
      return 1.5;
    case 'Decimal':
      return new Prisma.Decimal('12.500000');
    case 'Boolean':
      return true;
    case 'DateTime':
      return column.dateOnly ? new Date('2026-06-15T00:00:00.000Z') : NOW;
    case 'Json':
      return {};
    default: {
      const values = enumValues(column.type);
      if (values.length === 0) {
        throw new Error(`No sample for ${column.name}: ${column.type}`);
      }
      return values[0];
    }
  }
}

/**
 * The row the Prisma client returns for `model` with no `select`: `values`
 * for the given columns, a sample for every other required column, and
 * `null` (or a sample, with `fillNullable`) for every other nullable one.
 */
export function modelRow(
  model: string,
  values: Record<string, unknown> = {},
  options: { fillNullable?: boolean } = {},
): Record<string, unknown> {
  const columns = modelColumns(model);
  const known = new Set(columns.map((column) => column.name));
  for (const key of Object.keys(values)) {
    if (!known.has(key)) throw new Error(`${model} has no column ${key}`);
  }
  const row: Record<string, unknown> = {};
  columns.forEach((column, index) => {
    if (column.name in values) {
      const value = values[column.name];
      // The client reads a written DbNull/JsonNull back as null and a
      // Decimal column back as Prisma.Decimal.
      row[column.name] =
        value === Prisma.DbNull || value === Prisma.JsonNull
          ? null
          : column.type === 'Decimal' && typeof value === 'string'
            ? new Prisma.Decimal(value)
            : value;
    } else if (column.optional && !options.fillNullable) {
      row[column.name] = null;
    } else {
      row[column.name] = sampleValue(column, index);
    }
  });
  return row;
}

type Mock = jest.Mock<Promise<unknown>, [Record<string, unknown>?]>;
export type FakeDelegate = Record<string, Mock>;
export type FakePrisma = Record<string, FakeDelegate> & {
  $transaction: jest.Mock;
  $queryRaw: jest.Mock;
  $executeRaw: jest.Mock;
};

function fakeDelegate(model: string): FakeDelegate {
  const made: FakeDelegate = {};
  const defaults: Record<string, (args?: Record<string, unknown>) => unknown> =
    {
      create: (args) =>
        modelRow(model, (args?.data ?? {}) as Record<string, unknown>),
      updateMany: () => ({ count: 1 }),
      count: () => 0,
      findMany: () => [],
      aggregate: () => ({ _max: {}, _sum: {} }),
      createMany: () => ({ count: 1 }),
    };
  return new Proxy(made, {
    get(target, method) {
      if (typeof method !== 'string') return undefined;
      if (!target[method]) {
        const fallback = defaults[method];
        target[method] = jest.fn((args?: Record<string, unknown>) =>
          Promise.resolve(fallback ? fallback(args) : null),
        );
      }
      return target[method];
    },
  });
}

/**
 * An in-memory Prisma double: each delegate method is a jest mock created on
 * first use. `create` answers `modelRow(model, data)` (the whole stored row);
 * reads answer `null`/`[]` until a spec sets them. `$transaction` runs its
 * callback against the same double.
 */
export function fakePrisma(): FakePrisma {
  const delegates: Record<string, FakeDelegate> = {};
  const fake: Record<string, unknown> = {};
  const proxy = new Proxy(fake, {
    get(target, name) {
      if (typeof name !== 'string' || name === 'then') return undefined;
      if (target[name] === undefined) {
        if (name === '$transaction') {
          target[name] = jest.fn((run: unknown) =>
            typeof run === 'function'
              ? (run as (tx: unknown) => unknown)(proxy)
              : Promise.all(run as unknown[]),
          );
        } else if (name.startsWith('$')) {
          target[name] = jest.fn(() => Promise.resolve([]));
        } else {
          delegates[name] = fakeDelegate(name);
          target[name] = delegates[name];
        }
      }
      return target[name];
    },
  });
  return proxy as FakePrisma;
}
