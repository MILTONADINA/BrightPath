import { Prisma } from '@prisma/client';
import {
  decodeCompoundListCursor,
  encodeCompoundListCursor,
  type ListCursorBinding,
  type ListCursorCompoundKind,
} from './bound-list-cursor.helper';

/**
 * PREFLIGHT G4.2: one compound keyset page, `ORDER BY sort DESC, id DESC`.
 *
 * The seek is a PostgreSQL row comparison over the exact stored sort value.
 * Prisma cannot do this: it sends a DateTime filter at millisecond precision,
 * so `created_at < '…123456Z'` silently becomes `< '…123Z'` and drops rows
 * (verified against PostgreSQL 17 with @prisma/client). The page is therefore
 * read with `$queryRaw`; callers hydrate the returned ids through Prisma.
 */

export interface CompoundKeysetRow {
  id: string;
  /** Exact stored sort value as PostgreSQL text (see the kind's pattern). */
  sort: string;
}

export type CompoundBinding = ListCursorBinding & {
  keyKind: ListCursorCompoundKind;
};

const IDENTIFIER = /^[a-z_]+$/;
const OPERATORS: Readonly<Record<string, string>> = {
  gte: '>=',
  gt: '>',
  lte: '<=',
  lt: '<',
};

function isScalar(value: unknown): value is string | number | boolean | Date {
  return (
    typeof value === 'string' ||
    typeof value === 'number' ||
    typeof value === 'boolean' ||
    value instanceof Date
  );
}

function condition(name: string, value: unknown, allowed: readonly string[]) {
  if (!allowed.includes(name) || !IDENTIFIER.test(name))
    throw new Error(`Unmapped keyset filter column: ${name}`);
  const column = Prisma.raw(`t."${name}"`);
  if (isScalar(value)) return Prisma.sql`${column} = ${value}`;
  if (value === null || typeof value !== 'object' || Array.isArray(value))
    throw new Error(`Unsupported keyset filter on ${name}`);
  const parts = Object.entries(value).map(([op, operand]) => {
    if (op === 'in' && Array.isArray(operand))
      return operand.length === 0
        ? Prisma.sql`FALSE`
        : Prisma.sql`${column} IN (${Prisma.join(operand)})`;
    const operator = Object.hasOwn(OPERATORS, op) ? OPERATORS[op] : undefined;
    if (operator && isScalar(operand))
      return Prisma.sql`${column} ${Prisma.raw(operator)} ${operand}`;
    throw new Error(`Unsupported keyset filter operator on ${name}: ${op}`);
  });
  if (parts.length === 0) throw new Error(`Empty keyset filter on ${name}`);
  return Prisma.sql`(${Prisma.join(parts, ' AND ')})`;
}

/**
 * Compile the caller's Prisma `where` into the same predicate for raw SQL.
 * Only the closed column list and the operators above are accepted; anything
 * else throws, so the SQL page cannot silently widen or narrow the Prisma
 * count over the same object. `undefined` fields are ignored, as Prisma does.
 */
export function prismaWhereSql(
  where: Readonly<Record<string, unknown>>,
  allowed: readonly string[],
): Prisma.Sql {
  const parts = Object.entries(where)
    .filter(([, value]) => value !== undefined)
    .map(([name, value]) => condition(name, value, allowed));
  if (parts.length === 0) return Prisma.sql`TRUE`;
  return Prisma.join(parts, ' AND ');
}

/**
 * Fetch one bounded page: at most `limit` rows plus one lookahead row. The
 * cursor is decoded and MAC-checked before any row is read.
 */
export async function compoundKeysetPage(
  run: (sql: Prisma.Sql) => Promise<CompoundKeysetRow[]>,
  input: {
    binding: CompoundBinding;
    after: string | undefined;
    limit: number;
    /** FROM clause with alias `t`, e.g. `public.audit_logs t`. */
    from: Prisma.Sql;
    /** Predicate over alias `t` (see prismaWhereSql). */
    where: Prisma.Sql;
    /** Sort column over alias `t`: `t.created_at` or `t.session_date`. */
    sortColumn: Prisma.Sql;
  },
): Promise<{
  rows: CompoundKeysetRow[];
  hasMore: boolean;
  nextCursor: string | null;
}> {
  const { binding, limit } = input;
  const cursor = decodeCompoundListCursor(input.after, binding);
  const isDate = binding.keyKind === 'date-id';
  const sortText = isDate
    ? Prisma.sql`to_char(${input.sortColumn}, 'YYYY-MM-DD')`
    : Prisma.sql`to_char(${input.sortColumn} AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')`;
  const seek = cursor
    ? Prisma.sql`AND (${input.sortColumn}, t.id) < (${cursor.sort}::${Prisma.raw(isDate ? 'date' : 'timestamptz')}, ${cursor.id}::uuid)`
    : Prisma.empty;
  const fetched =
    await run(Prisma.sql`SELECT t.id::text AS id, ${sortText} AS sort
    FROM ${input.from}
    WHERE (${input.where}) ${seek}
    ORDER BY ${input.sortColumn} DESC, t.id DESC
    LIMIT ${limit + 1}`);
  const rows = fetched.slice(0, limit);
  const hasMore = fetched.length > limit;
  const last = rows.at(-1);
  return {
    rows,
    hasMore,
    nextCursor:
      hasMore && last
        ? encodeCompoundListCursor({ sort: last.sort, id: last.id }, binding)
        : null,
  };
}

/** Hydrated rows in the keyset order (Prisma returns `id IN` in any order). */
export function inKeysetOrder<T extends { id: string }>(
  rows: readonly CompoundKeysetRow[],
  hydrated: readonly T[],
): T[] {
  const byId = new Map(hydrated.map((row) => [row.id, row]));
  return rows.flatMap((row) => {
    const found = byId.get(row.id);
    return found ? [found] : [];
  });
}
