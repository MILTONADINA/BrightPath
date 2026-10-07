import { InternalServerErrorException, Logger } from '@nestjs/common';
import { assertSafeTenantPath } from '../files/path-safety.helper';

/**
 * Bucket that assignment/submission attachments live in: the canonical upload
 * lifecycle's `uploads` bucket (INV-STORAGE-006), which is also where the
 * retired multipart writer put the legacy objects this helper may purge.
 */
export const ASSIGNMENT_STORAGE_BUCKET = 'uploads';

/** Grep-able marker for the "attachment bytes survived a delete" alert. */
export const ATTACHMENT_PURGE_FAILED_MARKER = 'ATTACHMENT_PURGE_FAILED';

/** Narrow structural view of the supabase-js storage client (remove only). */
export interface AttachmentStorageClient {
  storage: {
    from(bucket: string): {
      remove(paths: string[]): Promise<{ error: { message: string } | null }>;
    };
  };
}

export interface RemoveAttachmentObjectArgs {
  client: AttachmentStorageClient;
  logger: Logger;
  /** `file_path` as stored on assignment_files / submission_files. */
  path: string | null | undefined;
  /** Caller's tenant — the stored key MUST be prefixed with it. */
  tenantId: string;
  /** Row id, for operator-facing logs only. */
  fileId: string;
}

/**
 * Destroy the LEGACY storage object behind an attachment BEFORE its metadata
 * row is deleted.
 *
 * Scope (INV-STORAGE-006): attachments now reference a canonical file record
 * that the delete retires in the same transaction (the retention reaper owns
 * those bytes). This purge runs only for a record-less key of the retired
 * multipart writer's exact shape, decided by planEvidenceRemoval.
 *
 * Why it exists (R-audit F0619): the delete endpoints used to drop only the
 * Prisma row. The retired multipart writer handed out a `getPublicUrl` link
 * from the shared `uploads` bucket, so the bytes stayed world-retrievable at
 * the already distributed URL while the API reported the attachment deleted.
 *
 * Ordering is deliberate — bytes first, row second:
 *   - bytes-then-row: a failure after the purge leaves a row pointing at a gone
 *     object (visible, retryable, no data exposure);
 *   - row-then-bytes: a failure after the row delete orphans the object with no
 *     pointer left to find it — permanently public, which is the original bug.
 *
 * FAIL CLOSED. supabase-js RESOLVES with `{ error }` and never throws, so an
 * unchecked `remove()` reproduces the defect silently. On any failure we raise
 * and the caller must NOT delete the row: "retry later", never "forget forever".
 *
 * The stored key is re-validated at the point of destruction. `remove()` now
 * takes a DB-sourced path, which would otherwise be a cross-tenant destruction
 * primitive for any legacy row holding a key outside the caller's tenant
 * prefix. Such a key is refused (never removed) and the delete fails closed.
 */
export async function removeAttachmentStorageObject(
  args: RemoveAttachmentObjectArgs,
): Promise<void> {
  const { client, logger, path, tenantId, fileId } = args;

  if (typeof path !== 'string' || path.length === 0) {
    // No key was ever recorded, so there is no object this row can point at.
    // Nothing can be leaked by removing the row; log for operator visibility.
    logger.warn(
      `Attachment ${fileId} has no stored file_path — no storage object to remove`,
    );
    return;
  }

  try {
    assertSafeTenantPath(path, tenantId);
  } catch {
    logger.error(
      `${ATTACHMENT_PURGE_FAILED_MARKER} id="${fileId}" path="${path}": key is not a safe ` +
        `tenant-scoped path — REFUSING to remove; manual review required`,
    );
    throw new InternalServerErrorException(
      'Attachment storage object could not be verified as belonging to this tenant; the attachment was not deleted',
    );
  }

  const { error } = await client.storage
    .from(ASSIGNMENT_STORAGE_BUCKET)
    .remove([path]);
  if (error) {
    logger.error(
      `${ATTACHMENT_PURGE_FAILED_MARKER} id="${fileId}" path="${path}": ${error.message} — ` +
        `bytes are STILL retrievable, attachment metadata retained for retry`,
    );
    throw new InternalServerErrorException(
      'Failed to remove the stored attachment; the attachment was not deleted',
    );
  }
  logger.log(
    `Attachment object purged: ${ASSIGNMENT_STORAGE_BUCKET}/${path} (id=${fileId})`,
  );
}
