import type { FileCategory } from './dto';
import {
  FileIngestState,
  LEGACY_UNSCANNED_POLICY_VERSION,
} from './file-ingest-state';
import type { FileBinding, FileRecordsClient } from './file-binding.helper';
import { assertSafeTenantPath } from './path-safety.helper';

/** The one private bucket every uploaded-evidence object lives in. */
export const EVIDENCE_BUCKET = 'uploads';

/** Every URL shape a provider link to an `uploads` object can take. */
const UPLOADS_URL_MARKERS = [
  `/storage/v1/object/public/${EVIDENCE_BUCKET}/`,
  `/storage/v1/object/sign/${EVIDENCE_BUCKET}/`,
  `/storage/v1/object/${EVIDENCE_BUCKET}/`,
];

/**
 * The `uploads` object key a business row's stored locator names: a bare key
 * as stored, or the key inside a provider URL for that bucket (decoded so a
 * `%2e%2e%2f` cannot slip past the path guard). Any other absolute URL is not
 * an object of ours and yields null.
 */
export function uploadsObjectKey(
  locator: string | null | undefined,
): string | null {
  if (typeof locator !== 'string') return null;
  const value = locator.trim();
  if (value.length === 0) return null;
  for (const marker of UPLOADS_URL_MARKERS) {
    const at = value.indexOf(marker);
    if (at === -1) continue;
    const raw = value
      .slice(at + marker.length)
      .split('?')[0]
      .split('#')[0];
    if (raw.length === 0) return null;
    try {
      return decodeURIComponent(raw);
    } catch {
      return null;
    }
  }
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(value)) return null;
  return value;
}

/**
 * INV-STORAGE-006 legacy rule: a key is servable as legacy only when it is a
 * safe key in this tenant with EXACTLY one name segment under the retired
 * writer's prefix (`{tenant}/submissions/{id}/`, …). The prefix itself must
 * be tenant-scoped and `/`-terminated, or nothing matches.
 */
export function isLegacyEvidenceKey(
  key: string | null,
  tenantId: string,
  legacyPrefix: string | null | undefined,
): key is string {
  if (!key || !legacyPrefix || !tenantId) return false;
  if (!legacyPrefix.startsWith(`${tenantId}/`) || !legacyPrefix.endsWith('/'))
    return false;
  try {
    assertSafeTenantPath(key, tenantId);
  } catch {
    return false;
  }
  if (!key.startsWith(legacyPrefix)) return false;
  const name = key.slice(legacyPrefix.length);
  return name.length > 0 && !name.includes('/');
}

/** One business row's stored reference to uploaded evidence. */
export interface EvidenceRef {
  /** Server-internal locator stored on the business row. */
  locator: string | null | undefined;
  /** The resource the canonical record must be bound to. */
  binding: FileBinding;
  /** Category used for a legacy object's download disposition. */
  category: FileCategory;
  fileName?: string | null;
  /** The business row's uploader: admits an unbound pre-binding record. */
  uploaderId?: string | null;
  /** Exact `/`-terminated key prefix the retired server writer used. */
  legacyPrefix?: string | null;
}

export type EvidenceState =
  FileIngestState | typeof LEGACY_UNSCANNED_POLICY_VERSION | 'unavailable';

/** What a domain read may return for one stored reference — never a path. */
export interface EvidenceLink {
  fileId: string | null;
  url: string | null;
  ingestState: EvidenceState;
}

/** Mints one short-lived download capability (FilesStorageService shape). */
export type SignEvidenceDownload = (
  key: string,
  fileName?: string,
  category?: string | null,
) => Promise<string | undefined>;

const UNAVAILABLE: EvidenceLink = {
  fileId: null,
  url: null,
  ingestState: 'unavailable',
};

interface CandidateRecord {
  id: string;
  path: string;
  file_name: string;
  category: string | null;
  ingest_state: string;
  entity_type: string | null;
  entity_id: string | null;
  uploaded_by: string | null;
  deleted_at: Date | null;
}

function recordServesRef(record: CandidateRecord, ref: EvidenceRef): boolean {
  if (record.deleted_at !== null) return false;
  if (
    record.entity_type === ref.binding.entityType &&
    record.entity_id === ref.binding.entityId
  ) {
    return true;
  }
  return (
    record.entity_id === null &&
    !!ref.uploaderId &&
    record.uploaded_by === ref.uploaderId
  );
}

async function resolveOne(
  sign: SignEvidenceDownload,
  tenantId: string,
  ref: EvidenceRef,
  key: string | null,
  record: CandidateRecord | undefined,
): Promise<EvidenceLink> {
  if (!key) return UNAVAILABLE;
  if (record) {
    // A record exists for this key, so the legacy branch is closed for it:
    // only the record bound to THIS resource (or its uploader's pre-binding
    // record) may be served, and only once inspection made it usable.
    if (!recordServesRef(record, ref)) return UNAVAILABLE;
    const state = record.ingest_state as FileIngestState;
    if (state !== FileIngestState.USABLE) {
      return { fileId: record.id, url: null, ingestState: state };
    }
    const url = await sign(record.path, record.file_name, record.category);
    return {
      fileId: record.id,
      url: url ?? null,
      ingestState: FileIngestState.USABLE,
    };
  }
  if (!isLegacyEvidenceKey(key, tenantId, ref.legacyPrefix)) return UNAVAILABLE;
  const url = await sign(key, ref.fileName ?? undefined, ref.category);
  return {
    fileId: null,
    url: url ?? null,
    ingestState: LEGACY_UNSCANNED_POLICY_VERSION,
  };
}

/**
 * INV-STORAGE-006 read: resolve each business row's stored locator into what
 * the client may see. The CALLER must already have authorized the business
 * resource; this only decides which bytes that authorization reaches. A
 * download capability is minted only for a usable record bound to the row's
 * resource (or its uploader's pre-binding record), or for a key with no
 * record at all that has the retired writer's exact legacy shape.
 */
export async function resolveEvidenceLinks(
  prisma: FileRecordsClient,
  sign: SignEvidenceDownload,
  tenantId: string,
  refs: readonly EvidenceRef[],
): Promise<EvidenceLink[]> {
  const keys = refs.map((ref) => uploadsObjectKey(ref.locator));
  const distinct = [...new Set(keys.filter((k): k is string => k !== null))];
  const records: CandidateRecord[] =
    distinct.length === 0 || !tenantId
      ? []
      : await prisma.file_records.findMany({
          // prisma-scan-allow-unbounded: one row per distinct stored key of
          // business rows the caller already loaded and authorized, and
          // (tenant_id, path) is unique — the IN-list bounds the result.
          where: { tenant_id: tenantId, path: { in: distinct } },
          select: {
            id: true,
            path: true,
            file_name: true,
            category: true,
            ingest_state: true,
            entity_type: true,
            entity_id: true,
            uploaded_by: true,
            deleted_at: true,
          },
        });
  const byKey = new Map(records.map((record) => [record.path, record]));
  return Promise.all(
    refs.map((ref, index) => {
      const key = keys[index];
      return resolveOne(
        sign,
        tenantId,
        ref,
        key,
        key === null ? undefined : byKey.get(key),
      );
    }),
  );
}
