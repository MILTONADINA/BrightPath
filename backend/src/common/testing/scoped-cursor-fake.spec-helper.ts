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

export function fakeMatches(row: FakeRow, where: Where = {}): boolean {
  return Object.entries(where).every(([key, condition]) => {
    if (condition === undefined) return true;
    if (key === 'AND') {
      return [condition].flat().every((w) => fakeMatches(row, w as Where));
    }
    if (key === 'OR') {
      return (condition as Where[]).some((w) => fakeMatches(row, w));
    }
    if (condition === null) return (row[key] ?? null) === null;
    if (typeof condition === 'object' && !(condition instanceof Date)) {
      if ('in' in condition) {
        return (condition.in as unknown[]).includes(row[key]);
      }
      throw new Error(`fake does not model the filter on ${key}`);
    }
    return row[key] === condition;
  });
}

export function fakeTable(rows: FakeRow[]) {
  return {
    findMany: jest.fn(async (args: KeysetArgs & { where?: Where } = {}) =>
      prismaKeysetFindMany(
        rows.filter((row) => fakeMatches(row, args.where)),
        rows,
        args,
      ),
    ),
    findFirst: jest.fn(
      async (args: { where?: Where } = {}) =>
        rows.find((row) => fakeMatches(row, args.where)) ?? null,
    ),
    count: jest.fn(
      async (args: { where?: Where } = {}) =>
        rows.filter((row) => fakeMatches(row, args.where)).length,
    ),
  };
}

/** A version 2 page cursor naming `id`, as any caller can write one. */
export function cursorNaming(id: string): string {
  return Buffer.from(JSON.stringify({ version: 2, id })).toString('base64url');
}
