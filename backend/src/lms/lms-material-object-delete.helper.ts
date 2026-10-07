import { InternalServerErrorException, Logger } from '@nestjs/common';
import { assertSafeTenantPath } from '../files/path-safety.helper';

/**
 * Bucket course-material files live in: the canonical upload lifecycle's
 * `uploads` bucket (INV-STORAGE-006), which also holds the legacy objects the
 * retired multipart writer created and this helper may purge.
 */
export const LMS_MATERIAL_STORAGE_BUCKET = 'uploads';

/** Grep-able marker for the "material bytes survived a delete" alert. */
export const MATERIAL_PURGE_FAILED_MARKER = 'MATERIAL_OBJECT_PURGE_FAILED';

/**
 * Shapes a Supabase storage link can take for our bucket. `getPublicUrl`
 * produces the `/public/` form; signed links use `/sign/`; the authenticated
 * form has neither segment. Everything after the marker is the object key.
 */
const STORAGE_URL_MARKERS = [
  `/storage/v1/object/public/${LMS_MATERIAL_STORAGE_BUCKET}/`,
  `/storage/v1/object/sign/${LMS_MATERIAL_STORAGE_BUCKET}/`,
  `/storage/v1/object/${LMS_MATERIAL_STORAGE_BUCKET}/`,
];

/** Narrow structural view of the supabase-js storage client (remove only). */
export interface MaterialStorageClient {
  storage: {
    from(bucket: string): {
      remove(paths: string[]): Promise<{ error: { message: string } | null }>;
    };
  };
}

export interface RemoveMaterialObjectArgs {
  client: MaterialStorageClient;
  logger: Logger;
  /** `file_url` as stored on course_materials. */
  fileUrl: string | null | undefined;
  /** Caller's tenant — the resolved key MUST be prefixed with it. */
  tenantId: string;
  /** Row id, for operator-facing logs only. */
  materialId: string;
}

/**
 * Resolve the `uploads`-bucket object key a course material's `file_url`
 * points at, or null when the column does not reference an object of ours.
 *
 * course_materials has NO file_path column (verify against schema.prisma —
 * `file_url String?` is the only pointer), so the key has to be recovered from
 * the stored value. Two shapes occur in rows written before INV-STORAGE-006:
 *   - the `getPublicUrl` link the retired multipart writer handed back;
 *   - a bare `${tenantId}/lms-materials/...` key.
 * Rows written since hold the bare canonical key of the bound record. Every
 * shape must resolve, or one of them leaks its bytes forever.
 *
 * null means "not an object in our bucket" — e.g. a YouTube/CDN link stored on
 * a link-type material. That is NOT a failure: there is nothing to purge and
 * the row may be deleted. A key we cannot prove safe is a different case and is
 * rejected by the caller instead.
 */
export function materialStorageKey(
  fileUrl: string | null | undefined,
): string | null {
  if (typeof fileUrl !== 'string') return null;
  const value = fileUrl.trim();
  if (value.length === 0) return null;

  for (const marker of STORAGE_URL_MARKERS) {
    const at = value.indexOf(marker);
    if (at === -1) continue;
    const raw = value
      .slice(at + marker.length)
      .split('?')[0]
      .split('#')[0];
    if (raw.length === 0) return null;
    // Decode BEFORE validating: `%2e%2e%2f` must be seen as `../` by
    // assertSafeTenantPath, not smuggled past it.
    try {
      return decodeURIComponent(raw);
    } catch {
      return raw;
    }
  }

  // An absolute URL on some other host is an object we never created.
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(value)) return null;
  return value;
}

/**
 * Destroy the LEGACY storage object behind a course material BEFORE its row
 * (or its file_url pointer) is dropped.
 *
 * Scope (INV-STORAGE-006): a material's file is now a canonical record the
 * delete retires in the same transaction (the retention reaper owns those
 * bytes). This purge runs only when removeMaterialEvidence planned
 * `purge-legacy`: no record claims the key, it has the retired writer's exact
 * shape, and no other material of the tenant still references it.
 *
 * Why it exists (twin of F0619): the retired LmsMaterialsCreateService
 * uploadFile wrote `${tenantId}/lms-materials/${uuid}-${name}` into the
 * `uploads` bucket and handed out its getPublicUrl link, while
 * DELETE /lms/materials/:id and DELETE /lms/materials/:id/file dropped only
 * the Prisma row. The bytes stayed retrievable at the already distributed URL
 * while the API reported the material deleted — the defect fixed for
 * assignment attachments.
 *
 * Ordering is deliberate — bytes first, row second:
 *   - bytes-then-row: a failure after the purge leaves a row pointing at a gone
 *     object (visible, retryable, no data exposure);
 *   - row-then-bytes: a failure after the row delete orphans the object with no
 *     pointer left to find it — permanently public, the original bug.
 *
 * FAIL CLOSED. supabase-js RESOLVES with `{ error }` and never throws, so an
 * unchecked `remove()` reproduces the defect silently. On any failure we raise
 * and the caller must NOT delete the row: "retry later", never "forget
 * forever".
 *
 * The key is re-validated at the point of destruction. The retired create
 * routes persisted a CLIENT-supplied file_url, so without this check
 * `remove()` would be a cross-tenant destruction primitive for those rows: a
 * caller could have stored another tenant's key and then deleted their
 * material to destroy it. Such a key is refused (never removed) and the
 * delete fails closed.
 */
export async function removeMaterialStorageObject(
  args: RemoveMaterialObjectArgs,
): Promise<void> {
  const { client, logger, fileUrl, tenantId, materialId } = args;

  const key = materialStorageKey(fileUrl);
  if (key === null) {
    logger.warn(
      `Course material ${materialId} has no ${LMS_MATERIAL_STORAGE_BUCKET} object to remove ` +
        `(file_url=${fileUrl ?? 'null'})`,
    );
    return;
  }

  try {
    assertSafeTenantPath(key, tenantId);
  } catch {
    logger.error(
      `${MATERIAL_PURGE_FAILED_MARKER} id="${materialId}" key="${key}": not a safe ` +
        `tenant-scoped path — REFUSING to remove; manual review required`,
    );
    throw new InternalServerErrorException(
      'Course material storage object could not be verified as belonging to this tenant; the material was not deleted',
    );
  }

  const { error } = await client.storage
    .from(LMS_MATERIAL_STORAGE_BUCKET)
    .remove([key]);
  if (error) {
    logger.error(
      `${MATERIAL_PURGE_FAILED_MARKER} id="${materialId}" key="${key}": ${error.message} — ` +
        `bytes are STILL retrievable, material row retained for retry`,
    );
    throw new InternalServerErrorException(
      'Failed to remove the stored course-material file; the material was not deleted',
    );
  }
  logger.log(
    `Course-material object purged: ${LMS_MATERIAL_STORAGE_BUCKET}/${key} (id=${materialId})`,
  );
}
