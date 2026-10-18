import { readFileSync } from 'fs';
import { join } from 'path';
import { Prisma } from '@prisma/client';

/** The shape callers (the specs) read results and rows in. */
export type FakeRow = Record<string, any>;
/** What this file handles internally: nothing is assumed about a cell until it is narrowed. */
export type Row = Record<string, unknown>;
export const asRows = (value: unknown): Row[] =>
  ([] as Row[]).concat(value as Row | Row[]);

// ---------------------------------------------------------------------------
// The shape Prisma enforces, read from the schema.
// ---------------------------------------------------------------------------
export const SCALARS = new Set([
  'String',
  'Int',
  'Boolean',
  'DateTime',
  'Json',
  'Decimal',
  'BigInt',
  'Float',
  'Bytes',
]);

export interface ModelShape {
  /** Non-null scalar columns: a `null` filter or value is rejected. */
  required: ReadonlySet<string>;
  /** Required columns with no default: a create must supply them. */
  mustSupply: ReadonlySet<string>;
}

let shapes: Map<string, ModelShape> | undefined;

export function prismaModelShape(model: string): ModelShape | undefined {
  if (!shapes) {
    const text = readFileSync(
      join(__dirname, '..', '..', 'prisma', 'schema.prisma'),
      'utf8',
    );
    shapes = new Map();
    for (const block of text.matchAll(/^model (\w+) \{([\s\S]*?)^\}/gm)) {
      const required = new Set<string>();
      const mustSupply = new Set<string>();
      for (const line of block[2].split('\n')) {
        const field = /^\s{2}(\w+)\s+(\w+)(\[\]|\?)?(\s.*)?$/.exec(line);
        if (!field) continue;
        const [, name, type, modifier, rest = ''] = field;
        if (!SCALARS.has(type) || modifier) continue; // relation, list or optional
        required.add(name);
        if (!/@default\(|@updatedAt/.test(rest)) mustSupply.add(name);
      }
      shapes.set(block[1], { required, mustSupply });
    }
  }
  return shapes.get(model);
}

export function validationError(message: string) {
  return new Prisma.PrismaClientValidationError(message, {
    clientVersion: 'test',
  });
}

export const isNullFilter = (cond: unknown): boolean =>
  cond === null ||
  (typeof cond === 'object' &&
    cond !== null &&
    !(cond instanceof Date) &&
    ((cond as Row).equals === null || (cond as Row).not === null));

/** Reject what Prisma rejects: a null filter on a required scalar, at any depth. */
export function assertWhereAcceptedByPrisma(
  model: string,
  where: Row | undefined,
): void {
  if (!where) return;
  const shape = prismaModelShape(model);
  for (const [key, cond] of Object.entries(where)) {
    if (key === 'AND' || key === 'OR' || key === 'NOT') {
      for (const part of asRows(cond)) {
        assertWhereAcceptedByPrisma(model, part);
      }
    } else if (shape?.required.has(key) && isNullFilter(cond)) {
      throw validationError(
        `Argument \`${key}\` must not be null (${model}.${key} is a required column).`,
      );
    }
  }
}

export function assertDataAcceptedByPrisma(
  model: string,
  data: Row,
  creating: boolean,
): void {
  const shape = prismaModelShape(model);
  if (!shape) return;
  for (const [key, value] of Object.entries(data)) {
    if (value === null && shape.required.has(key)) {
      throw validationError(
        `Argument \`${key}\` must not be null (${model}.${key} is a required column).`,
      );
    }
  }
  if (creating) {
    for (const key of shape.mustSupply) {
      if (data[key] === undefined) {
        throw validationError(`Argument \`${key}\` is missing.`);
      }
    }
  }
}
