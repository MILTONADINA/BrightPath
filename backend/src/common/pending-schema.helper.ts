import { ServiceUnavailableException } from '@nestjs/common';
import { isUndefinedTableError, pgSqlState } from './pg-error.util';

/**
 * INV-CONTRACT-008 — shipped code may depend only on the APPLIED schema.
 *
 * `schema.prisma` is the DESIRED schema and `supabase/migrations/` is a queue.
 * Production is `backend/prisma/migrations/0_baseline/migration.sql` plus
 * `backend/prisma/applied-ddl.sql`. Where those two disagree, Prisma still
 * emits the desired column/table into the SQL it sends, and Postgres answers
 * 42703 (undefined_column) / 42P01 (undefined_table) — surfacing as Prisma
 * P2022 / P2021 and, because `mapPrismaError` deliberately leaves those at
 * their default, as an opaque HTTP 500.
 *
 * Two distinct remedies live here, because the defect has two distinct shapes:
 *
 *  1. The code does not NEED the desired-only column and merely projects it by
 *     accident — an unprojected `findMany`/`create` selects every scalar the
 *     Prisma model declares. The fix is an explicit `omit`, so the SELECT /
 *     RETURNING list names only applied columns. The `*_UNAPPLIED_OMIT`
 *     constants below are that projection, one per model, each naming the
 *     migration that would make the column real.
 *
 *  2. The feature genuinely REQUIRES the pending object and cannot work without
 *     it (an absent table has no substitute). Inventing a fallback would mean
 *     fabricating state the database does not hold, so those call sites fail
 *     CLOSED through `requireAppliedSchema`: the caller gets a 503 that names
 *     the missing migration instead of a 500 that names nothing.
 *
 * Neither remedy is a substitute for applying the migration; they make the
 * deployed system honest about which half of the schema it is running on.
 */

/** Postgres SQLSTATE 42703 — undefined_column ("column ... does not exist"). */
export const PG_UNDEFINED_COLUMN = '42703';

/** Postgres SQLSTATE 42883 — undefined_function ("function ... does not exist"). */
export const PG_UNDEFINED_FUNCTION = '42883';

/** Pending migrations this module fails closed against, by file name. */
export const PENDING_MIGRATION = {
  ACTIVITY_SESSION_ATTENDANCE:
    '20260817020000_w008_activity_session_attendance.sql',
  HOD_AUTHORITY_AND_SCOPING:
    '20260817021000_w008_hod_authority_and_scoping.sql',
  FILE_UPLOAD_PATH_CLAIMS: '20260817011000_file_upload_path_claims.sql',
  FILE_INGEST_LIFECYCLE: '20261018060000_file_ingest_lifecycle.sql',
  DURABLE_DUNNING_DISPATCHES: '20260817014000_durable_dunning_dispatches.sql',
  MEDICAL_ENCRYPTION_ENVELOPES:
    '20260817032000_w011_medical_encryption_envelopes.sql',
  SCHEDULE_PRINCIPAL_TRANSFERS:
    '20260817013000_schedule_principal_transfers.sql',
  BOARDING_ORGANIZATION_OWNERSHIP:
    '20260902090000_boarding_organization_ownership.sql',
  DURABLE_REALTIME_EVENT_FEED: '20260904120000_durable_realtime_event_feed.sql',
  CANONICAL_PASSKEY_CEREMONIES:
    '20260904170000_canonical_passkey_ceremonies.sql',
  DURABLE_BULK_IMPORT_JOBS: '20260904180000_durable_bulk_import_jobs.sql',
  DURABLE_BFF_SESSIONS: '20260906020000_durable_bff_sessions.sql',
  ASSESSMENT_SOFT_DELETE: '20261018020000_assessment_soft_delete.sql',
} as const;

/**
 * `subjects.department_id` ships only in 20260817021000_w008_hod_authority_
 * and_scoping.sql. The applied table has nine columns and none of them is it.
 */
export const SUBJECTS_UNAPPLIED_OMIT = { department_id: true } as const;

/**
 * Announcement department and immutable school ownership ship together in the
 * HOD authority/scoping migration. The applied table has neither column.
 */
export const ANNOUNCEMENTS_UNAPPLIED_OMIT = {
  department_id: true,
  organization_id: true,
} as const;

/**
 * `departments.school_id` was DROPPED by applied migration 20260528000001 in
 * favour of the canonical `organization_id`; only the unapplied
 * 20260728084000_restore_school_id_until_contract_cutover.sql brings it back.
 */
export const DEPARTMENTS_UNAPPLIED_OMIT = { school_id: true } as const;

/** `department_delegations.permission_key` is pending with HOD W008. */
export const DEPARTMENT_DELEGATIONS_UNAPPLIED_OMIT = {
  permission_key: true,
} as const;

/** `profiles.school_id` — dropped by the same applied contract cutover. */
export const PROFILES_UNAPPLIED_OMIT = { school_id: true } as const;

/** `user_invitations_v2.school_id` — dropped by the applied cutover. */
export const USER_INVITATIONS_V2_UNAPPLIED_OMIT = {
  school_id: true,
} as const;

/** `principal_transfer_requests.school_id` is pending schema. */
export const PRINCIPAL_TRANSFER_REQUESTS_UNAPPLIED_OMIT = {
  school_id: true,
} as const;

/**
 * `subscription_invoices.plan_instance_id` ships only in
 * 20260817015000_subscription_invoice_plan_identity.sql.
 */
export const SUBSCRIPTION_INVOICES_UNAPPLIED_OMIT = {
  plan_instance_id: true,
} as const;

interface DbErrorShape {
  code?: unknown;
  message?: unknown;
}

/**
 * True when the database rejected the statement because the RELATION, COLUMN,
 * or FUNCTION it named does not exist — i.e. the code is compiled against a
 * schema this deployment does not have.
 *
 * Deliberately narrow: a constraint violation, a serialization failure or a
 * connection fault must NOT be laundered into "pending migration", or a real
 * outage would be reported as a deployment gap.
 */
export function isMissingSchemaError(error: unknown): boolean {
  if (isUndefinedTableError(error)) return true;
  const sqlState = pgSqlState(error);
  if (sqlState === PG_UNDEFINED_COLUMN || sqlState === PG_UNDEFINED_FUNCTION) {
    return true;
  }
  if (!error || typeof error !== 'object') return false;
  const err = error as DbErrorShape;
  // Prisma P2022 — "The column `x` does not exist in the current database."
  if (err.code === 'P2022') return true;
  return (
    typeof err.message === 'string' &&
    /(?:column|function) .*does not exist/i.test(err.message)
  );
}

/**
 * A 503 that names the feature and the migration that would enable it.
 *
 * 503 rather than 500 because the request is not malformed and the server is
 * not broken: this deployment simply does not carry the schema the feature
 * needs, and retrying against a migrated deployment would succeed.
 */
export class PendingMigrationException extends ServiceUnavailableException {
  constructor(
    readonly feature: string,
    readonly migration: string,
  ) {
    super(
      `${feature} is unavailable on this deployment: database migration ` +
        `${migration} has not been applied.`,
    );
  }
}

/**
 * Run a database operation that requires a pending migration, converting the
 * "schema does not exist here" failure into an explicit, actionable 503.
 *
 * Every other error propagates untouched, so a genuine fault still 500s and
 * still alerts.
 */
export async function requireAppliedSchema<T>(
  feature: string,
  migration: string,
  run: () => Promise<T>,
): Promise<T> {
  try {
    return await run();
  } catch (error) {
    if (!isMissingSchemaError(error)) throw error;
    throw new PendingMigrationException(feature, migration);
  }
}
