/**
 * Canonical enrollment-status constants for `student_enrollments.status`.
 *
 * STATUS DRIFT (audit/launch-final): the enrollments module always wrote the
 * canonical `'enrolled'` (matching the schema `@default("enrolled")`), but two
 * students-module writers historically wrote the divergent `'active'` for the
 * SAME currently-enrolled state. Readers that filtered a single literal then
 * silently dropped rows written by the other path.
 *
 * Fix: writers now stamp the canonical {@link ENROLLMENT_STATUS_ENROLLED}.
 * Readers of the "currently enrolled" set must match BOTH values via
 * {@link ACTIVE_ENROLLMENT_STATUSES} because existing PROD rows still hold the
 * legacy `'active'` value. This read filter is TRANSITIONAL: once the
 * idempotent data-fix migration
 * (`UPDATE student_enrollments SET status='enrolled' WHERE status='active';`)
 * has run, readers may be simplified back to `'enrolled'` only.
 */
export const ENROLLMENT_STATUS_ENROLLED = 'enrolled';

/**
 * Read-side filter for "currently enrolled" rows. Matches both the canonical
 * `'enrolled'` and the legacy `'active'` value until the data migration runs.
 */
export const ACTIVE_ENROLLMENT_STATUSES = ['active', 'enrolled'] as const;

/**
 * Mutable list form of {@link ACTIVE_ENROLLMENT_STATUSES} for direct use in
 * Prisma `{ status: { in: ... } }` filters (Prisma's `in` wants a mutable
 * array; the `as const` tuple above is read-only). Same transitional values.
 */
export const ENROLLED_STATUSES: string[] = [...ACTIVE_ENROLLMENT_STATUSES];

/**
 * Every value a `status` query filter on `student_enrollments` may carry:
 * the canonical and legacy "enrolled" spellings plus the lifecycle states.
 */
export const ENROLLMENT_STATUS_FILTER_VALUES = [
  'enrolled',
  'active',
  'pending',
  'completed',
  'withdrawn',
  'transferred',
] as const;

/**
 * Prisma `status` predicate for a caller-supplied status. Either spelling of
 * "currently enrolled" expands to the transitional set so legacy un-backfilled
 * `'active'` rows are not dropped; any other status keeps its exact match.
 */
export function enrollmentStatusWhere(
  status: string,
): { in: string[] } | string {
  return ENROLLED_STATUSES.includes(status)
    ? { in: [...ENROLLED_STATUSES] }
    : status;
}
