import { pgSqlState } from './pg-error.util';

/** SQLSTATE check_violation, raised by every gate [73] history guard. */
const CHECK_VIOLATION = '23514';

/**
 * Gate [73] guarded history (INV-TENANCY-030, feature 14 FR-015): the database
 * refuses an undeclared change of a guarded history row with SQLSTATE 23514
 * and the message `<table>.history_guard`. Prisma reports that either with the
 * SQLSTATE in `meta.code` / `code`, or inside the message of an unknown-request
 * error, so both the guard name and the SQLSTATE are read from either place.
 */
export function isHistoryGuardRefusal(error: unknown, table: string): boolean {
  if (!error || typeof error !== 'object') return false;
  const message = (error as { message?: unknown }).message;
  if (typeof message !== 'string') return false;
  if (!message.includes(`${table}.history_guard`)) return false;
  return (
    pgSqlState(error) === CHECK_VIOLATION || message.includes(CHECK_VIOLATION)
  );
}

/**
 * Run one guarded write. The database's refusal becomes the caller's declared
 * domain error (never an unmapped 500); every other failure is rethrown as is.
 */
export async function refuseOnHistoryGuard<T>(
  write: PromiseLike<T>,
  table: string,
  declared: () => Error,
): Promise<T> {
  try {
    return await write;
  } catch (error) {
    if (isHistoryGuardRefusal(error, table)) throw declared();
    throw error;
  }
}
