import { PendingSchemaUnavailableError } from "../_shared/pending-schema.ts";

/**
 * assessments.deleted_at ships only in the queued migration below. Until it is
 * applied, every read that filters on it must fail closed as a named 503
 * (PENDING_SCHEMA_UNAVAILABLE) instead of an opaque 500.
 */
export const ASSESSMENT_SOFT_DELETE_FEATURE =
  "class-performance-assessment-soft-delete";
export const ASSESSMENT_SOFT_DELETE_MIGRATION =
  "20261018020000_assessment_soft_delete.sql";

type PageResult<T> = { data: T[] | null; error: unknown };

/**
 * Only a missing-column error naming deleted_at is attributed to the pending
 * migration; any other 42703 stays a plain failure.
 */
function isMissingAssessmentSoftDeleteColumn(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const fields = error as Record<string, unknown>;
  if (fields.code !== "42703") return false;
  return [fields.message, fields.details, fields.hint].some(
    (text) => typeof text === "string" && text.includes("deleted_at"),
  );
}

/**
 * Runs one keyset page read that depends on assessments.deleted_at. The query
 * itself must be built inside `invoke`, so the fail-closed boundary covers the
 * actual dependency, not a detached probe.
 */
/**
 * Maps the one error that means "the soft-delete migration is not applied" to
 * the named pending-schema error. Call it INSIDE `requireAppliedSchema(...)` at
 * the query site, so the schema scanner (gate [52]) sees the boundary around
 * the dependent chain. Any other error passes through unchanged and is rethrown
 * by `requireAppliedSchema`.
 */
export function mapAssessmentSoftDeleteColumnError<
  R extends { error: unknown },
>(
  result: R,
): R {
  if (isMissingAssessmentSoftDeleteColumn(result.error)) {
    throw new PendingSchemaUnavailableError(
      ASSESSMENT_SOFT_DELETE_FEATURE,
      ASSESSMENT_SOFT_DELETE_MIGRATION,
      { cause: result.error },
    );
  }
  return result;
}
