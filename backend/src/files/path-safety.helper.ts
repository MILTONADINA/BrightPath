import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { FileCategory, FILE_SIZE_LIMITS, isMimeTypeAllowed } from './dto';

/** Storage object listing entry shape (only the fields we read). */
interface StorageListEntry {
  name: string;
  metadata?: { size?: number; mimetype?: string } | null;
}

/**
 * Resolve the ACTUAL stored object's MIME + size from the storage listing,
 * preferring real metadata over the client-declared values and falling back to
 * the client values only when storage omits them. Throws FILE_NOT_FOUND when
 * the listing came back empty (the upload never completed).
 *
 * Returning the resolved pair (rather than trusting the client) is what lets
 * confirmUpload re-validate type/size against the real bytes.
 */
export function resolveStoredObjectMeta(
  fileList: StorageListEntry[] | null | undefined,
  objectName: string,
  clientMime: string,
  clientSize: number,
): { resolvedMime: string; resolvedSize: number } {
  if (fileList && fileList.length === 0) {
    throw new DomainException(
      ErrorCode.FILE_NOT_FOUND,
      'File not found in storage. Ensure the upload completed successfully.',
      { path: objectName },
    );
  }

  const entry = fileList?.find((f) => f.name === objectName) ?? fileList?.[0];
  const meta = entry?.metadata ?? undefined;
  return {
    resolvedMime: meta?.mimetype ?? clientMime ?? 'application/octet-stream',
    resolvedSize: typeof meta?.size === 'number' ? meta.size : clientSize,
  };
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
 * `removeObject` is the storage delete callback (`from(bucket).remove([path])`);
 * it is awaited so the bad bytes are gone before we throw.
 */
export async function assertStoredObjectAllowed(
  path: string,
  category: FileCategory,
  resolvedMime: string,
  resolvedSize: number,
  removeObject: () => Promise<unknown>,
): Promise<void> {
  if (!isMimeTypeAllowed(resolvedMime, category)) {
    await removeObject();
    throw new DomainException(
      ErrorCode.FILE_TYPE_NOT_ALLOWED,
      `Stored file type "${resolvedMime}" is not allowed for category "${category}"`,
      { path, mimeType: resolvedMime, category },
    );
  }

  const limit = FILE_SIZE_LIMITS[category];
  if (resolvedSize > limit) {
    await removeObject();
    throw new DomainException(
      ErrorCode.FILE_SIZE_EXCEEDED,
      `Stored file size ${resolvedSize} bytes exceeds the limit of ${limit} bytes for category "${category}"`,
      { path, size: resolvedSize, limit, category },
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
 * suggesting `fileName` when present); otherwise `undefined` (inline). @supabase
 * /supabase-js v2 supports the `download` option on createSignedUrl.
 */
export function buildSignedUrlOptions(
  fileName?: string,
  category?: string | null,
): { download: string | boolean } | undefined {
  if (!category || !FORCE_ATTACHMENT_CATEGORIES.has(category)) return undefined;
  return { download: fileName || true };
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
