import { Prisma } from '@prisma/client';
import { Row, asRows } from './library-fake-db-shape';

// ---------------------------------------------------------------------------
// Row matching (the Prisma where operators the services use).
// ---------------------------------------------------------------------------
export function fakeMatch(row: Row, where: Row | undefined): boolean {
  if (!where) return true;
  return Object.entries(where).every(([key, cond]) => {
    if (key === 'AND') return asRows(cond).every((c) => fakeMatch(row, c));
    if (key === 'OR') return asRows(cond).some((c) => fakeMatch(row, c));
    if (key === 'NOT') return !asRows(cond).some((c) => fakeMatch(row, c));
    return fakeField(row[key], cond);
  });
}

/** Ordered comparison as the database does it (numbers, strings, dates). */
export type Ordered = number;

export function fakeField(value: unknown, cond: unknown): boolean {
  // Prisma's JSON filter: `{ path: [...keys], equals }` compares one nested value.
  if (typeof cond === 'object' && cond !== null && 'path' in cond) {
    const { path, ...rest } = cond as { path: string[] } & Row;
    const nested = path.reduce<unknown>(
      (at, key) =>
        typeof at === 'object' && at !== null ? (at as Row)[key] : undefined,
      value,
    );
    return fakeField(nested, rest);
  }
  if (cond === null) return value === null || value === undefined;
  if (cond instanceof Date) return value instanceof Date && +value === +cond;
  if (typeof cond !== 'object') return value === cond;
  return Object.entries(cond).every(([op, arg]) => {
    if (op === 'in') return (arg as unknown[]).includes(value);
    if (op === 'not')
      return arg === null ? value != null : !fakeField(value, arg);
    if (op === 'gt') return (value as Ordered) > (arg as Ordered);
    if (op === 'gte') return (value as Ordered) >= (arg as Ordered);
    if (op === 'lt') return (value as Ordered) < (arg as Ordered);
    if (op === 'lte') return (value as Ordered) <= (arg as Ordered);
    if (op === 'equals') return value === arg;
    if (op === 'mode') return true;
    if (op === 'contains')
      return String((value as string | null | undefined) ?? '')
        .toLowerCase()
        .includes(String(arg).toLowerCase());
    throw new Error(`fake db: unsupported operator ${op}`);
  });
}

export function fakeUniqueViolation(index: string) {
  return new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
    code: 'P2002',
    clientVersion: 'test',
    meta: { target: index },
  });
}
