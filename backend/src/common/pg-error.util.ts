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

/** Postgres SQLSTATE 42P01 — undefined_table ("relation ... does not exist"). */
export const PG_UNDEFINED_TABLE = '42P01';

/** Postgres SQLSTATE 40P01 - deadlock_detected. */
export const PG_DEADLOCK_DETECTED = '40P01';
/** Postgres SQLSTATE 40001 - serialization_failure. */
export const PG_SERIALIZATION_FAILURE = '40001';

interface RawDbErrorShape {
  code?: unknown;
  meta?: {
    code?: unknown;
    /** Prisma driver adapters (adapter-pg) carry the driver error here. */
    driverAdapterError?: {
      cause?: { originalCode?: unknown; code?: unknown } | null;
    } | null;
  } | null;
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
  // A driver adapter (the production PrismaPg) reports the same failure as
  // P2010 with the SQLSTATE under meta.driverAdapterError.cause.
  const adapterCause = err.meta?.driverAdapterError?.cause;
  const adapterCode = adapterCause?.originalCode ?? adapterCause?.code;
  if (typeof adapterCode === 'string') return adapterCode;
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

/**
 * True for a failure PostgreSQL itself says to retry: a deadlock the server broke
 * by aborting this transaction (40P01), a serialization failure (40001) or
 * Prisma's own typed P2034 ("write conflict or a deadlock"). The aborted
 * transaction left no effect, so re-running the whole unit of work is safe; any
 * other fault is NOT transient and must surface.
 */
export function isTransientTransactionConflict(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  if ((error as RawDbErrorShape).code === 'P2034') return true;
  const state = pgSqlState(error);
  return state === PG_DEADLOCK_DETECTED || state === PG_SERIALIZATION_FAILURE;
}
