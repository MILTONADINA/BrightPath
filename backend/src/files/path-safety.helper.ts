import { Logger } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { FileCategory, FILE_SIZE_LIMITS, isMimeTypeAllowed } from './dto';
import { downloadDispositionName } from './upload-file-name.helper';

const logger = new Logger('PathSafety');

/** Storage object listing entry shape (only the fields we read). */
interface StorageListEntry {
  name: string;
  metadata?: { size?: number; mimetype?: string; eTag?: string } | null;
}

/**
 * Resolve the ACTUAL stored object's MIME + size from the storage listing.
 *
 * FAIL CLOSED — this function is the ONLY thing standing between a presigned
 * upload and a registered file record, so "we could not check" must never read
 * as "the check passed":
 *
 *  - `data: null` (supabase-js RESOLVES with `{ data: null, error }` on a
 *    listing outage — it does not throw). Previously this fell through and the
 *    client-declared MIME/size were substituted, so a listing outage registered
 *    a live record for bytes we never proved exist, with type/size the client
 *    chose. Now a retryable storage-verification error, distinct from
 *    FILE_NOT_FOUND so the caller can tell "retry" from "you never uploaded it".
 *  - no entry whose name EXACTLY equals `objectName`. `list()` is called with a
 *    `search` filter, which is a substring match, so the previous
 *    `?? fileList?.[0]` fallback could resolve a DIFFERENT object's metadata.
 *    An empty array lands here too (the upload never completed).
 *  - an entry without usable metadata. Trusting `clientMime`/`clientSize` at
 *    this point defeats the entire purpose of the call: assertStoredObjectAllowed
 *    would then re-validate the CLIENT's claims against the allow-list rather
 *    than the real bytes, admitting a disallowed or oversized object.
 *
 * `clientMime`/`clientSize` are retained purely as diagnostics on the failure
 * details — they are never authoritative.
 */
export function resolveStoredObjectMeta(
  fileList: StorageListEntry[] | null | undefined,
  objectName: string,
  clientMime: string,
  clientSize: number,
): { resolvedMime: string; resolvedSize: number; resolvedEtag: string } {
  const claimed = { claimedMimeType: clientMime, claimedSize: clientSize };

  if (!Array.isArray(fileList)) {
    throw new DomainException(
      ErrorCode.INTERNAL_ERROR,
      'Could not verify the uploaded object in storage. Please retry the confirmation.',
      { path: objectName, reason: 'storage-listing-unavailable', ...claimed },
    );
  }

  const entry = fileList.find((f) => f.name === objectName);
  if (!entry) {
    throw new DomainException(
      ErrorCode.FILE_NOT_FOUND,
      'File not found in storage. Ensure the upload completed successfully.',
      { path: objectName },
    );
  }

  const meta = entry.metadata ?? undefined;
  const mimetype = meta?.mimetype;
  const size = meta?.size;
  if (typeof mimetype !== 'string' || mimetype.length === 0) {
    throw new DomainException(
      ErrorCode.INTERNAL_ERROR,
      'Could not verify the uploaded object in storage. Please retry the confirmation.',
      { path: objectName, reason: 'storage-metadata-missing', ...claimed },
    );
  }
  if (typeof size !== 'number' || !Number.isFinite(size)) {
    throw new DomainException(
      ErrorCode.INTERNAL_ERROR,
      'Could not verify the uploaded object in storage. Please retry the confirmation.',
      { path: objectName, reason: 'storage-metadata-missing', ...claimed },
    );
  }
  // INV-STORAGE-004: the object's identity is fixed at confirmation. A later
  // inspection may promote only the object whose eTag and size still match,
  // so a listing without an eTag cannot be confirmed (fail closed).
  const eTag = meta?.eTag;
  if (typeof eTag !== 'string' || eTag.length === 0) {
    throw new DomainException(
      ErrorCode.INTERNAL_ERROR,
      'Could not verify the uploaded object in storage. Please retry the confirmation.',
      { path: objectName, reason: 'storage-etag-missing', ...claimed },
    );
  }

  return { resolvedMime: mimetype, resolvedSize: size, resolvedEtag: eTag };
}

/**
 * Validate the ACTUAL stored object (real content-type + size resolved from
 * storage metadata) against the canonical per-category allow-list and size cap,
 * mirroring the checks the presigned-URL request enforced up front.
 *
 * SEC: the presigned-upload flow lets a client PUT arbitrary bytes to the
 * signed path and then confirm with a forged MIME/size. Trusting the
 * client-declared values would let an html/svg/executable be stored and later
 * served (stored XSS) and would bypass the size cap (DoS). We re-validate the
 * REAL stored metadata here and delete the offending object before it can be
 * registered or served.
 *
 * `removeObject` is the storage delete callback (`from(bucket).remove([path])`).
 *
 * Storage clients commonly RESOLVE with `{ data, error }` instead of throwing.
 * `await removeObject()` on a `Promise<unknown>` therefore treated a REFUSED
 * delete (rate limit, 5xx, revoked service key) exactly like a successful one:
 * the script-bearing object stayed in the public `uploads` bucket, at the
 * uploader's chosen path, with no DB row and not one log line, while the
 * caller returned "type not allowed" as though the bytes were gone. The
 * delete's result is now inspected, the failure is an ERROR-level operator
 * alert, and the thrown exception states whether the object was actually
 * removed instead of implying it.
 */
export interface StorageRemoveOutcome {
  error: { message?: string } | null;
}

export type RemoveStoredObject = () => Promise<StorageRemoveOutcome>;

/**
 * Delete the rejected object and REPORT whether it is really gone.
 * Never throws: the rejection verdict below is the caller's answer, and a
 * cleanup failure must not mask it — it must be visible on its own.
 */
async function removeRejectedObject(
  path: string,
  reason: string,
  removeObject: RemoveStoredObject,
): Promise<boolean> {
  let outcome: StorageRemoveOutcome | null | undefined;
  try {
    outcome = await removeObject();
  } catch (thrown) {
    logger.error(
      `ORPHANED REJECTED UPLOAD "${path}" (${reason}): storage delete threw ${String(thrown)}`,
    );
    return false;
  }
  if (!outcome || !('error' in outcome)) {
    logger.error(
      `ORPHANED REJECTED UPLOAD "${path}" (${reason}): storage returned no observable delete result`,
    );
    return false;
  }
  if (outcome.error) {
    logger.error(
      `ORPHANED REJECTED UPLOAD "${path}" (${reason}): storage delete refused — ${outcome.error.message ?? JSON.stringify(outcome.error)}`,
    );
    return false;
  }
  return true;
}

export async function assertStoredObjectAllowed(
  path: string,
  category: FileCategory,
  resolvedMime: string,
  resolvedSize: number,
  removeObject: RemoveStoredObject,
): Promise<void> {
  if (!isMimeTypeAllowed(resolvedMime, category)) {
    const objectRemoved = await removeRejectedObject(
      path,
      `disallowed type ${resolvedMime}`,
      removeObject,
    );
    throw new DomainException(
      ErrorCode.FILE_TYPE_NOT_ALLOWED,
      `Stored file type "${resolvedMime}" is not allowed for category "${category}"`,
      { path, mimeType: resolvedMime, category, objectRemoved },
    );
  }

  const limit = FILE_SIZE_LIMITS[category];
  if (resolvedSize > limit) {
    const objectRemoved = await removeRejectedObject(
      path,
      `size ${resolvedSize} over ${limit}`,
      removeObject,
    );
    throw new DomainException(
      ErrorCode.FILE_SIZE_EXCEEDED,
      `Stored file size ${resolvedSize} bytes exceeds the limit of ${limit} bytes for category "${category}"`,
      { path, size: resolvedSize, limit, category, objectRemoved },
    );
  }
}

/**
 * Categories whose signed download URLs are minted with a forced attachment
 * (Content-Disposition: attachment) so the browser DOWNLOADS rather than renders
 * the bytes inline. Defense-in-depth against stored XSS: even if a
 * script-bearing type slipped past the allow-list, an attachment response will
 * not execute in the viewer's origin. Avatars are excluded (must render inline,
 * and are raster-only via the allow-list anyway). (SEC.)
 */
const FORCE_ATTACHMENT_CATEGORIES: ReadonlySet<string> = new Set([
  FileCategory.DOCUMENT,
  FileCategory.ASSIGNMENT,
  FileCategory.CHAT_ATTACHMENT,
]);

/**
 * Build the Supabase `createSignedUrl` options for a stored object: for
 * attachment categories returns `{ download }` (forcing a download disposition,
 * suggesting a transport-safe rendering of `fileName` when one exists — see
 * downloadDispositionName, INV-STORAGE-007); otherwise `undefined` (inline).
 * @supabase/supabase-js v2 supports the `download` option on createSignedUrl.
 */
export function buildSignedUrlOptions(
  fileName?: string,
  category?: string | null,
): { download: string | boolean } | undefined {
  if (!category || !FORCE_ATTACHMENT_CATEGORIES.has(category)) return undefined;
  return { download: downloadDispositionName(fileName) ?? true };
}

/**
 * Guard a client-supplied storage object key against path traversal and
 * cross-tenant escape.
 *
 * Storage keys are forward-slash strings (not OS paths), so a string check is
 * the correct, portable defense — DO NOT use Node `path` here, it would mangle
 * forward-slash keys on Windows.
 *
 * A prefix check alone is unsafe: `tenantA/../tenantB/secret.pdf` STARTS WITH
 * `tenantA/` (passes a naive `startsWith`) but normalizes to another tenant's
 * object. We therefore hard-reject any `..` segment, a leading `/`, backslashes
 * and NUL bytes BEFORE applying the tenant-prefix check. A normalized key that
 * still begins with `${tenantId}/` is safe.
 */
export function assertSafeTenantPath(path: string, tenantId: string): void {
  if (
    typeof path !== 'string' ||
    path.length === 0 ||
    path.includes('..') ||
    path.startsWith('/') ||
    path.includes('\\') ||
    path.includes('\0')
  ) {
    throw new DomainException(
      ErrorCode.OPERATION_NOT_PERMITTED,
      'Invalid file path',
      { path },
    );
  }

  if (!path.startsWith(`${tenantId}/`)) {
    throw new DomainException(
      ErrorCode.OPERATION_NOT_PERMITTED,
      'File path does not belong to your tenant',
    );
  }
}
