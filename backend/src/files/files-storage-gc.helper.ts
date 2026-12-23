import { Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  PURGE_TRANSACTION,
  legacyBytesHeld,
} from './usage/files-legacy-hold.helper';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { assertSafeTenantPath } from './path-safety.helper';
import { UserRole } from '../auth/roles.decorator';
import {
  requiredOrganizationRecordScopeWhere,
  resolveActorRoleRows,
  scopeFromRoleRowsForCapabilities,
} from '../common/organization-scope.helper';

/**
 * Storage garbage collection for deleted `file_records`.
 *
 * DATA-LOSS / PII: deleting a file used to stamp `deleted_at` and nothing else,
 * deferring the actual object removal to a "background job" that did not exist
 * anywhere in this repository. So deleted student photos, medical scans and ID
 * documents stayed downloadable from the bucket forever to anyone holding or
 * able to mint a signed URL, while the API told callers they were deleted.
 *
 * The job now exists: `purgeExpiredFileObjects` below, invoked by Vercel Cron
 * through `files-cron.controller.ts` (the same pattern as
 * subscription-lifecycle — in-process @Cron does not fire on request-scoped
 * serverless functions).
 *
 * Purging synchronously inside the user-facing DELETE was considered and
 * rejected: it makes one mis-click by an ADMIN irreversibly destroy a medical
 * scan, with no restore endpoint and no confirmation step. Deferring to the
 * reaper keeps the documented retention window real AND still guarantees the
 * bytes go away. `FILE_PURGE_RETENTION_DAYS` and the DELETE endpoint's
 * published description must stay in agreement.
 */

/** Narrow structural view of the supabase-js storage client (remove only). */
export interface StorageRemoveClient {
  storage: {
    from(bucket: string): {
      remove(paths: string[]): Promise<{ error: { message: string } | null }>;
    };
  };
}

export interface PurgeStoredObjectArgs {
  prisma: PrismaService;
  client: StorageRemoveClient;
  logger: Logger;
  bucket: string;
  tenantId: string;
  path: string;
}

export interface SoftDeleteFileArgs extends Omit<
  PurgeStoredObjectArgs,
  'path'
> {
  fileId: string;
  userId: string;
}

/**
 * Outcome of a byte purge.
 * - `purged`           — the storage object is gone.
 * - `still-referenced` — another LIVE file_record points at the same object,
 *                        so the bytes were deliberately KEPT.
 * - `failed`           — storage refused/errored; bytes are still retrievable
 *                        and an ERROR was logged for operator follow-up.
 * - `held`             — an evidence hold is in force (feature 55 GR-11): the
 *                        bytes were deliberately KEPT.
 */
export type PurgeOutcome = 'purged' | 'still-referenced' | 'failed' | 'held';

/** Grep-able marker for the "PII bytes survived a delete" operator alert. */
export const PURGE_FAILED_MARKER = 'STORAGE_PURGE_FAILED';

/**
 * Best-effort destruction of a single storage object.
 *
 * Never throws: a storage outage must not un-delete (or appear to un-delete)
 * the row the caller already deleted. Every non-purge outcome is logged, the
 * hard failures at ERROR level, because the alternative — a silent no-op — is
 * exactly the bug this helper exists to close.
 */
export async function purgeStoredObject(
  args: PurgeStoredObjectArgs,
): Promise<PurgeOutcome> {
  const { prisma, logger, bucket, tenantId, path } = args;
  try {
    // The hold check and the delete share one transaction and its row locks.
    return await prisma.$transaction(async (tx) => {
      if (!(await legacyBytesHeld(tx, tenantId, [path])))
        return removeStoredObject(tx, args);
      logger.warn(`Storage object "${bucket}/${path}" retained: evidence hold`);
      return 'held';
    }, PURGE_TRANSACTION);
  } catch (e) {
    logger.error(
      `${PURGE_FAILED_MARKER} bucket="${bucket}" path="${path}": ${String(e)} — deleted bytes may still be retrievable, manual check required`,
    );
    return 'failed';
  }
}

/** The removal itself. The caller holds the transaction that found no hold. */
async function removeStoredObject(
  tx: Prisma.TransactionClient,
  args: Omit<PurgeStoredObjectArgs, 'prisma'>,
): Promise<PurgeOutcome> {
  const { client, logger, bucket, tenantId, path } = args;
  try {
    // Validate the key AT THE POINT OF DESTRUCTION, not only at upload.
    // assertSafeTenantPath was added in R74 and guards confirmUpload
    // (files-storage.service.ts) — but it post-dates the table, so a legacy
    // row can hold a path that is not tenant-prefixed. While delete was
    // non-destructive that was harmless; once this function can remove bytes,
    // an unvalidated stored path becomes a cross-tenant destruction primitive.
    // Refuse rather than remove something we cannot prove belongs to
    // this tenant.
    try {
      assertSafeTenantPath(path, tenantId);
    } catch {
      logger.error(
        `${PURGE_FAILED_MARKER} bucket="${bucket}" path="${path}": path is not a safe tenant-scoped key — REFUSING to remove; manual review required`,
      );
      return 'failed';
    }
    // Never destroy bytes a LIVE row still points at: confirmUpload is
    // idempotent on `path`, so re-confirming a storage key whose previous row
    // was deleted yields a second row over the SAME object. tenant_id is in the
    // WHERE because Prisma runs as service_role and bypasses RLS.
    const stillReferenced = await tx.file_records.findFirst({
      where: { tenant_id: tenantId, path, deleted_at: null },
      select: { id: true },
    });
    if (stillReferenced) {
      logger.warn(
        `Storage object "${bucket}/${path}" retained: still referenced by live file_record ${stillReferenced.id}`,
      );
      return 'still-referenced';
    }

    // supabase-js RESOLVES with { error } and NEVER throws — an unchecked call
    // here would reproduce the original bug (bytes silently left behind).
    const { error } = await client.storage.from(bucket).remove([path]);
    if (error) {
      logger.error(
        `${PURGE_FAILED_MARKER} bucket="${bucket}" path="${path}": ${error.message} — deleted bytes may still be retrievable, manual check required`,
      );
      return 'failed';
    }
    logger.log(`Storage object purged: ${bucket}/${path}`);
    return 'purged';
  } catch (e) {
    logger.error(
      `${PURGE_FAILED_MARKER} bucket="${bucket}" path="${path}": ${String(e)} — deleted bytes may still be retrievable, manual check required`,
    );
    return 'failed';
  }
}

/** Structural view of the storage client the durable cleanup needs. */
export interface StorageRemoveListClient {
  storage: {
    from(bucket: string): {
      remove(
        paths: string[],
      ): Promise<{ data?: unknown; error: { message: string } | null }>;
      list(
        folder: string,
        options: { search: string; limit: number },
      ): Promise<{
        data: Array<{ name: string }> | null;
        error: { message: string } | null;
      }>;
    };
  };
}

/**
 * Result of removing one exact object for the durable cleanup (FR-008).
 * - `removed`       — remove succeeded AND a follow-up listing proves absence.
 * - `already-absent`— the object was not there before this removal attempt.
 * - `failed`        — the object is still listed after the attempt.
 * - `indeterminate` — no trustworthy answer (thrown/timed-out call, an error
 *                     with the object no longer listed, or a listing that
 *                     could not be read): never reported as purged.
 */
export type ExactRemoveOutcome =
  'removed' | 'already-absent' | 'failed' | 'indeterminate';

function splitStoragePath(path: string): { folder: string; name: string } {
  const slash = path.lastIndexOf('/');
  return slash < 0
    ? { folder: '', name: path }
    : { folder: path.slice(0, slash), name: path.slice(slash + 1) };
}

/** Is the exact key listed? `null` when the provider did not answer. */
export async function objectPresent(
  client: StorageRemoveListClient,
  bucket: string,
  path: string,
): Promise<boolean | null> {
  const { folder, name } = splitStoragePath(path);
  const { data, error } = await client.storage
    .from(bucket)
    .list(folder, { search: name, limit: 100 });
  if (error || !data) return null;
  return data.some((entry) => entry.name === name);
}

/**
 * Remove EXACTLY one already-validated storage key and verify the outcome.
 *
 * Exactly one path is ever passed to remove(), so this can never delete
 * another object. Absence is confirmed by listing afterwards, so a provider
 * that answers "ok" without removing, or a lost response, can never be
 * reported as a purge. The caller must have run assertSafeTenantPath first.
 * Never throws.
 */
export async function removeExactStoredObject(
  client: StorageRemoveListClient,
  bucket: string,
  path: string,
): Promise<ExactRemoveOutcome> {
  try {
    const before = await objectPresent(client, bucket, path);
    if (before === null) return 'indeterminate';
    if (before === false) return 'already-absent';
    const { error } = await client.storage.from(bucket).remove([path]);
    const after = await objectPresent(client, bucket, path);
    // An error does not say the object survived: only a listing does.
    if (error) return after === true ? 'failed' : 'indeterminate';
    if (after === null) return 'indeterminate';
    return after ? 'failed' : 'removed';
  } catch {
    return 'indeterminate';
  }
}

/**
 * Days a soft-deleted file stays recoverable before the reaper destroys its
 * bytes. The published API contract (files-management.controller DELETE) states
 * this window, so the two must agree.
 */
export const FILE_PURGE_RETENTION_DAYS = 30;

/** Max rows one reaper invocation will purge — bounded per CLAUDE.md. */
export const FILE_PURGE_BATCH = 100;

/** Bound on the keyset walk past unpurgeable rows — see purgeExpiredFileObjects. */
export const FILE_PURGE_MAX_SCAN_PAGES = 20;

/**
 * Can this row's stored path be safely handed to storage.remove()? Deterministic
 * and I/O-free, so screening a starved row costs nothing.
 */
export function isPurgeablePath(path: string, tenantId: string): boolean {
  try {
    assertSafeTenantPath(path, tenantId);
    return true;
  } catch {
    return false;
  }
}

/** Roles that admit the legacy DELETE /files/:id route (RolesGuard pre-filter). */
export const FILE_DELETE_ROLES = [
  UserRole.ADMIN,
  UserRole.PRINCIPAL,
  UserRole.OWNER,
] as const;

/**
 * The school predicate for a legacy file soft-delete. Only role rows that
 * themselves authorize the delete count (an unrelated row in another school
 * donates nothing). A school-scoped caller reaches only rows of its schools —
 * never a tenant-wide (NULL organization_id) row; only a tenant-wide grant
 * acts on tenant-wide content. No authorizing row matches nothing (`in: []`).
 */
export async function fileDeleteScopeWhere(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
): Promise<Record<string, unknown>> {
  const rows = await resolveActorRoleRows(prisma, tenantId, userId);
  const scope = scopeFromRoleRowsForCapabilities(rows, FILE_DELETE_ROLES);
  return requiredOrganizationRecordScopeWhere(scope);
}

/**
 * Soft-delete a file record.
 *
 * Deliberately NON-destructive: the caller-facing DELETE stamps deleted_at and
 * nothing else, so an accidental delete of a student photo, medical scan or ID
 * document stays recoverable for FILE_PURGE_RETENTION_DAYS. Destroying the
 * bytes synchronously here would make a single mis-click by an ADMIN
 * irreversible, with no restore endpoint and no confirmation step — trading the
 * original bug ("deleted PII is retrievable forever") for a worse one.
 *
 * The bytes ARE destroyed — by purgeExpiredFileObjects below, once the
 * retention window has passed. That is what makes the API's retention promise
 * true rather than decorative.
 */
export async function softDeleteFileRecord(
  args: SoftDeleteFileArgs,
): Promise<void> {
  const { prisma, logger, fileId, tenantId, userId } = args;

  // AZ-012 / INV-TENANCY-061: scope belongs in the conditional write itself.
  const scopeWhere = await fileDeleteScopeWhere(prisma, tenantId, userId);
  const { count } = await prisma.file_records.updateMany({
    where: { id: fileId, tenant_id: tenantId, deleted_at: null, ...scopeWhere },
    data: { deleted_at: new Date() },
  });
  if (count === 0) {
    throw new DomainException(
      ErrorCode.FILE_NOT_FOUND,
      `File with ID "${fileId}" not found`,
    );
  }
  logger.log(
    `File soft-deleted: ${fileId} by user ${userId} in tenant ${tenantId} ` +
      `(bytes purged after ${FILE_PURGE_RETENTION_DAYS}d)`,
  );
}

function canList(
  client: StorageRemoveClient,
  bucket: string,
): client is StorageRemoveListClient {
  return 'list' in client.storage.from(bucket);
}

/**
 * GR-11: a purge transaction failed, possibly after its delete. List the bytes
 * again under the same locks, so a record whose bytes are gone is not left
 * behind for a later hold to name. Never throws.
 */
async function settleLostPurge(
  args: Omit<PurgeStoredObjectArgs, 'tenantId' | 'path'>,
  row: { id: string; tenant_id: string },
  paths: string[],
): Promise<'purged' | 'failed'> {
  const { prisma, client, logger, bucket } = args;
  if (!canList(client, bucket)) return 'failed';
  try {
    return await prisma.$transaction(async (tx) => {
      const held = await legacyBytesHeld(tx, row.tenant_id, paths);
      for (const path of paths) {
        if (!isPurgeablePath(path, row.tenant_id)) continue;
        if ((await objectPresent(client, bucket, path)) !== false)
          return 'failed';
      }
      if (held) {
        logger.error(
          `${PURGE_FAILED_MARKER} file_record ${row.id}: under an evidence hold and its bytes are not listed — record kept, manual review required`,
        );
        return 'failed';
      }
      await tx.file_records.delete({
        where: { id: row.id, tenant_id: row.tenant_id },
      });
      logger.warn(`File record ${row.id} dropped: its bytes are not listed`);
      return 'purged';
    }, PURGE_TRANSACTION);
  } catch (e) {
    logger.error(
      `${PURGE_FAILED_MARKER} file_record ${row.id}: ${String(e)} — record kept after a second failure`,
    );
    return 'failed';
  }
}

/**
 * LEGACY — no longer scheduled. Feature 15 FR-008 migrated the file-purge cron
 * onto the durable cleanup contract (`POST /internal/files/cleanup`,
 * usage/files-cleanup.service.ts); `GET /internal/cron/file-purge` now
 * delegates there and is denied before any claim while OWNER-FILE-001 holds.
 * Legacy `file_records` rows reach cleanup only after the D3-FILE-BACKFILL
 * labels them into `file_objects`; this function is kept, unreferenced by any
 * route, until that backfill retires the table (no parallel second purge).
 *
 * The reaper the original code's comment promised and never had.
 *
 * Destroys the storage objects of records soft-deleted longer ago than the
 * retention window. Invoked by Vercel Cron via the internal endpoint (see
 * files-cron.controller.ts) — the same pattern subscription-lifecycle uses,
 * because in-process @Cron does not fire on request-scoped serverless
 * functions.
 *
 * Bounded to FILE_PURGE_BATCH rows per run. A row is only marked purged when
 * the object is genuinely gone (or was already absent), so a storage outage
 * simply leaves it for the next run instead of losing track of it — the failure
 * mode must be "retry later", never "forget forever".
 */
export async function purgeExpiredFileObjects(args: {
  prisma: PrismaService;
  client: StorageRemoveClient;
  logger: Logger;
  bucket: string;
  retentionDays?: number;
  batchSize?: number;
}): Promise<{ scanned: number; purged: number; failed: number }> {
  const {
    prisma,
    client,
    logger,
    bucket,
    retentionDays = FILE_PURGE_RETENTION_DAYS,
    batchSize = FILE_PURGE_BATCH,
  } = args;

  const cutoff = new Date(Date.now() - retentionDays * 24 * 60 * 60 * 1000);

  // Keyset scan, NOT a single ordered page. A row whose stored path cannot be
  // validated can never be purged (purgeStoredObject refuses it), and it also
  // cannot be deleted here — the row is the only remaining pointer to bytes that
  // still exist. Under `orderBy id asc, take: batchSize` such a row sits at the
  // head of the page forever, so the same permanently-failing rows are retried
  // every run and every purgeable row behind them is starved: deleted PII is
  // retained indefinitely, which is the exact bug this reaper exists to fix.
  // Rows that cannot be attempted no longer consume the batch budget; the scan
  // walks past them (bounded) until batchSize rows have actually been attempted.
  type DueRow = {
    id: string;
    path: string;
    tenant_id: string;
    promoted_path: string | null;
  };
  const due: DueRow[] = [];
  let cursor: string | null = null;
  let skipped = 0;
  let held = 0;
  const pathsOf = (row: DueRow) =>
    row.promoted_path ? [row.promoted_path, row.path] : [row.path];
  for (let page = 0; page < FILE_PURGE_MAX_SCAN_PAGES; page++) {
    const rows: DueRow[] = await prisma.file_records.findMany({
      where: {
        deleted_at: { not: null, lt: cutoff },
        ...(cursor ? { id: { gt: cursor } } : {}),
      },
      // Feature 73: the promoted immutable copy is reaped with the staging bytes.
      select: { id: true, path: true, tenant_id: true, promoted_path: true },
      orderBy: { id: 'asc' },
      take: batchSize,
    });
    if (rows.length === 0) break;
    cursor = rows[rows.length - 1].id;
    for (const r of rows) {
      if (!isPurgeablePath(r.path, r.tenant_id)) {
        skipped++;
        continue;
      }
      // Screened like a bad path, so held rows never consume the batch.
      if (
        await prisma.$transaction((tx) =>
          legacyBytesHeld(tx, r.tenant_id, pathsOf(r)),
        )
      ) {
        held++;
        continue;
      }
      due.push(r);
      if (due.length >= batchSize) break;
    }
    if (due.length >= batchSize || rows.length < batchSize) break;
  }
  if (skipped > 0) {
    logger.error(
      `${PURGE_FAILED_MARKER} ${skipped} soft-deleted file_record(s) hold a path ` +
        `that is not a safe tenant-scoped key — their bytes CANNOT be purged ` +
        `automatically and need manual review. They no longer block the queue.`,
    );
  }

  let purged = 0;
  let failed = 0;
  for (const row of due) {
    const at = (path: string) => ({
      client,
      logger,
      bucket,
      tenantId: row.tenant_id,
      path,
    });
    // One transaction per record: the hold check, both byte removals and the
    // row delete, so no hold can be published between them (GR-11).
    const outcome = await prisma
      .$transaction(async (tx) => {
        if (await legacyBytesHeld(tx, row.tenant_id, pathsOf(row)))
          return 'held' as const;
        // Feature 73 FR-008: a promoted copy is purged first; any failure keeps
        // the row (the only pointer to the copy) for the next sweep.
        if (
          row.promoted_path &&
          isPurgeablePath(row.promoted_path, row.tenant_id) &&
          (await removeStoredObject(tx, at(row.promoted_path))) === 'failed'
        )
          return 'failed' as const;
        // Leave the row exactly as it is so the NEXT sweep retries it. The
        // failure mode here must be "try again later", never "forget forever".
        if ((await removeStoredObject(tx, at(row.path))) === 'failed')
          return 'failed' as const;
        // Bytes are gone (or a live row now owns them). Drop the locator row too:
        // its only purpose was to find the object, and it carries PII of its own
        // (file_name, path) which a GDPR erasure should not leave behind. There is
        // deliberately no `purged_at` column — file_records has none
        // (schema.prisma model file_records), and inventing one would need an
        // owner-gated migration to do a job that removing the row already does.
        // No relation in the schema points AT file_records (entity_type/entity_id
        // are soft references), so this orphans nothing.
        await tx.file_records.delete({
          where: { id: row.id, tenant_id: row.tenant_id },
        });
        return 'purged' as const;
      }, PURGE_TRANSACTION)
      .catch((e: unknown) => {
        // The delete may have run before the commit was lost. Go on sweeping.
        logger.error(
          `${PURGE_FAILED_MARKER} file_record ${row.id}: ${String(e)} — its bytes may already be gone`,
        );
        return settleLostPurge(
          { prisma, client, logger, bucket },
          row,
          pathsOf(row),
        );
      });
    if (outcome === 'failed') failed++;
    else if (outcome === 'purged') purged++;
    else held++;
  }
  if (held > 0)
    logger.warn(`File purge sweep kept ${held} record(s) under evidence hold`);

  if (due.length > 0) {
    logger.log(
      `File purge sweep: scanned=${due.length} purged=${purged} failed=${failed}`,
    );
  }
  return { scanned: due.length, purged, failed };
}
