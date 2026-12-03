/**
 * Postgres SQLSTATE helpers for raw-SQL call sites.
 *
 * Several raw-SQL paths wrap their query in a blanket `catch { return <soft
 * fail> }` so an OPTIONAL relation can be absent in a deployment without
 * 500-ing the caller. A blanket catch also swallows the class of error that
 * means the CODE is wrong — 42703 (undefined_column), 42P10 (no unique
 * constraint matching an ON CONFLICT target), 22P02 (invalid uuid text) — and
 * launders it into a successful-looking envelope. Two writes in this codebase
 * had therefore never once persisted while the API kept answering 200.
 *
 * Use `isUndefinedTableError` at those call sites so only a genuinely absent
 * RELATION degrades gracefully and every other fault surfaces as a 500 (and so
 * reaches Sentry).
 */

/** Postgres SQLSTATE 23505 — unique_violation. */
export const PG_UNIQUE_VIOLATION = '23505';

/** Postgres SQLSTATE 42P01 — undefined_table ("relation ... does not exist"). */
export const PG_UNDEFINED_TABLE = '42P01';

interface RawDbErrorShape {
  code?: unknown;
  meta?: { code?: unknown } | null;
  message?: unknown;
}

/**
 * The Postgres SQLSTATE behind an error, when there is one.
 *
 * Prisma reports a raw-query failure as a PrismaClientKnownRequestError with
 * code `P2010` and puts the real SQLSTATE in `meta.code`; a driver-level error
 * carries the SQLSTATE directly on `code`. Prisma's OWN codes (`P` + 4 digits)
 * are not SQLSTATEs, so they are deliberately excluded — treating `P2010` as a
 * SQLSTATE would make every raw failure look like the same error class.
 */
export function pgSqlState(error: unknown): string | undefined {
  if (!error || typeof error !== 'object') return undefined;
  const err = error as RawDbErrorShape;
  const metaCode = err.meta?.code;
  if (typeof metaCode === 'string') return metaCode;
  if (typeof err.code === 'string' && !/^P\d{4}$/.test(err.code)) {
    return err.code;
  }
  return undefined;
}

/**
 * True only when the RELATION itself does not exist.
 *
 * Three shapes are accepted because the same failure reaches us three ways:
 *  - SQLSTATE 42P01, on `meta.code` (Prisma raw) or `code` (driver);
 *  - Prisma's typed `P2021` ("table does not exist in the current database");
 *  - the driver wording Prisma embeds in a `P2010` message.
 *
 * Anything else — most importantly 42703 (undefined_column) — is a real fault
 * and must NOT be mistaken for "this optional table is not provisioned here".
 */
export function isUndefinedTableError(error: unknown): boolean {
  if (pgSqlState(error) === PG_UNDEFINED_TABLE) return true;
  if (!error || typeof error !== 'object') return false;
  const err = error as RawDbErrorShape;
  if (err.code === 'P2021') return true;
  return (
    typeof err.message === 'string' &&
    /relation .*does not exist/i.test(err.message)
  );
}
