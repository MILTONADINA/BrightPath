import {
  PENDING_MIGRATION,
  requireAppliedSchema,
} from '../common/pending-schema.helper';

/**
 * INV-CONTRACT-008: every file_records read/write now projects the
 * INV-STORAGE-004 lifecycle columns, which ship in the unapplied
 * 20261018060000_file_ingest_lifecycle.sql. On a deployment that has not
 * applied it, Postgres answers 42703 and Prisma P2022; this converts that into
 * an explicit 503 naming the migration instead of an opaque 500. It is not a
 * substitute for applying the migration before this code deploys.
 */
export function withAppliedFileSchema<T>(
  feature: string,
  run: () => Promise<T>,
): Promise<T> {
  return requireAppliedSchema(
    feature,
    PENDING_MIGRATION.FILE_INGEST_LIFECYCLE,
    run,
  );
}
