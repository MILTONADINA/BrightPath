/**
 * Server-side caps on how many items one edge-function invocation will process.
 *
 * Every one of these functions loops SEQUENTIALLY over a client-supplied array,
 * and an edge function has a hard wall-clock limit. With no upper bound, a large
 * array does not fail cleanly — it times out PART WAY THROUGH, leaving some rows
 * committed and some not, with no rollback and no report of where it stopped.
 * A 400 up front is strictly better than a partial, unreported mutation.
 *
 * R48 introduced this cap for `bulk-import-execute` as a local constant. The
 * identical unbounded loop in `bulk-create-users` was left uncapped, so the
 * limits live here now: one definition, applied at every batch entry point,
 * rather than a constant that has to be remembered a second time.
 */

/**
 * Data-row imports (students, grades, fees).
 *
 * Matches the backend's `@ArrayMaxSize(500)` on the equivalent REST path, so a
 * roster that the online importer accepts is not rejected by the edge one.
 */
export const MAX_IMPORT_ROWS = 500;

/**
 * Account creation — deliberately lower than MAX_IMPORT_ROWS.
 *
 * Each iteration is not a row insert: it is a sequential Auth Admin
 * `createUser` round-trip, a profile insert, and optionally an invitation
 * email — several network calls per user against a provider that rate-limits.
 * 500 accounts do not fit in the wall-clock budget that 500 plain rows do, and
 * exceeding it here strands half-created users (auth account exists, profile
 * may not) rather than merely dropping rows. 100 also matches the platform's
 * documented max page size in CLAUDE.md, so it is the same number admins
 * already see everywhere else.
 */
export const MAX_BULK_ACCOUNTS = 100;

/** One cardinality contract shared by import preflight and execution. */
export function bulkImportRowLimit(type: string | undefined): number {
  return type === "staff" || type === "parents"
    ? MAX_BULK_ACCOUNTS
    : MAX_IMPORT_ROWS;
}

/** Standard 400 body for an over-cap batch. */
export function batchTooLargeMessage(limit: number, noun: string): string {
  return `Batch exceeds the ${limit}-${noun} limit; split it into smaller batches.`;
}
