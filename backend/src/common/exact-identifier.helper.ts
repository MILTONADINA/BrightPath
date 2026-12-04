/**
 * Exact, case-insensitive identifier matching for Prisma `where` clauses.
 *
 * Prisma compiles `{ equals, mode: 'insensitive' }` to `ILIKE`, so `_` and `%`
 * in a caller-supplied address are wildcards: `al_ce@school.org` matches
 * `alice@school.org` (AUTH-003). Every identifier lookup that uses insensitive
 * equality must build its filter here so the value is matched literally.
 */

/** Escapes the ILIKE metacharacters (`\`, `%`, `_`) so the value is literal. */
export function escapeLikeLiteral(value: string): string {
  return value.replace(/[\\%_]/g, (ch) => `\\${ch}`);
}

/** `{ equals, mode: 'insensitive' }` that can only match the same identifier in another case. */
export function exactInsensitive(value: string): {
  equals: string;
  mode: 'insensitive';
} {
  return { equals: escapeLikeLiteral(value), mode: 'insensitive' };
}

/**
 * The single row of a lookup that was read with `take: 2`; `null` when there
 * is no match or when the identifier is ambiguous (two rows that differ only
 * by case). An ambiguous identifier is refused, never picked at random.
 */
export function soleMatch<T>(rows: readonly T[]): T | null {
  return rows.length === 1 ? rows[0] : null;
}
