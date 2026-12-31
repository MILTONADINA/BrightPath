/**
 * Test-only Prisma double for cursor scope specs (API-PAGE-AC-002). It really
 * evaluates `where`, and positions a cursor the way Prisma does: the cursor
 * row is found in the WHOLE table, whatever `where` says, so a list that hands
 * a foreign id straight to Prisma leaks exactly as it does in PostgreSQL.
 * Never imported by production code.
 */
import {
  type KeysetArgs,
  prismaKeysetFindMany,
} from './prisma-keyset-fake.spec-helper';

export type FakeRow = { id: string } & Record<string, unknown>;
type Where = Record<string, unknown>;

function isObject(value: unknown): value is Record<string, unknown> {
  return (
    typeof value === 'object' && value !== null && !(value instanceof Date)
  );
}

/** One `where` entry on one column or relation; anything unmodelled throws. */
function matchesField(
  value: unknown,
  key: string,
  condition: unknown,
): boolean {
  if (condition === null) return (value ?? null) === null;
  if (!isObject(condition)) return value === condition;
  if ('in' in condition) return (condition.in as unknown[]).includes(value);
  if ('not' in condition) return (value ?? null) !== condition.not;
  if ('some' in condition) {
    return (value as FakeRow[]).some((r) =>
      fakeMatches(r, condition.some as Where),
    );
  }
  if ('none' in condition) {
    return !((value ?? []) as FakeRow[]).some((r) =>
      fakeMatches(r, condition.none as Where),
    );
  }
  if (!isObject(value)) {
    if (value === null) return false;
    throw new Error(`fake does not model the filter on ${key}`);
  }
  return fakeMatches(value as FakeRow, (condition.is ?? condition) as Where);
}

export function fakeMatches(row: FakeRow, where: Where = {}): boolean {
  return Object.entries(where).every(([key, condition]) => {
    if (condition === undefined) return true;
    if (key === 'AND') {
      return [condition].flat().every((w) => fakeMatches(row, w as Where));
    }
    if (key === 'OR') {
      return (condition as Where[]).some((w) => fakeMatches(row, w));
    }
    if (key === 'NOT') {
      return ![condition].flat().some((w) => fakeMatches(row, w as Where));
    }
    return matchesField(row[key], key, condition);
  });
}

type SortTerm = 'asc' | 'desc' | { sort: 'asc' | 'desc' };

/** Prisma's `{ sort, nulls }` order term as the plain direction. */
function plainOrder(orderBy: unknown): KeysetArgs['orderBy'] {
  if (orderBy === undefined) return undefined;
  return [orderBy]
    .flat()
    .map((term) =>
      Object.fromEntries(
        Object.entries(term as Record<string, SortTerm>).map(
          ([field, sort]) => [
            field,
            typeof sort === 'string' ? sort : sort.sort,
          ],
        ),
      ),
    );
}

export function fakeTable(rows: FakeRow[]) {
  return {
    findMany: jest.fn((args: KeysetArgs & { where?: Where } = {}) =>
      Promise.resolve().then(() =>
        prismaKeysetFindMany(
          rows.filter((row) => fakeMatches(row, args.where)),
          rows,
          { ...args, orderBy: plainOrder(args.orderBy) },
        ),
      ),
    ),
    findFirst: jest.fn((args: { where?: Where } = {}) =>
      Promise.resolve().then(
        () => rows.find((row) => fakeMatches(row, args.where)) ?? null,
      ),
    ),
    count: jest.fn((args: { where?: Where } = {}) =>
      Promise.resolve().then(
        () => rows.filter((row) => fakeMatches(row, args.where)).length,
      ),
    ),
  };
}

/** A version 2 page cursor naming `id`: every caller can write one. */
export function cursorNaming(id: string): string {
  return Buffer.from(JSON.stringify({ version: 2, id })).toString('base64url');
}
