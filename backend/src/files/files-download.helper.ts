import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { FileCategory, FileResponseDto } from './dto';
import { resolvePromotedReadTarget } from './file-promoted-read.service';
import {
  FILE_LIFECYCLE_STATES,
  FileLifecycleState,
  READ_CAPABILITY_RESIDUAL_LIFETIME_SECONDS,
  readCapabilityDisclosure,
} from './file-lifecycle-policy.helper';

/**
 * Feature 73 (BPB-PROVIDER-CUSTODY) read/confirm projections for files.
 *
 * FR-010: a read capability (signed URL) is minted only by the guarded read,
 * which re-checks tenant, ownership and lifecycle authority on EVERY request
 * (FilesService.getFile). Once issued it cannot be recalled, so every issued
 * URL carries its explicit residual lifetime and expiry.
 *
 * FR-008/FR-009: a confirmation response reports the quarantined state and
 * never a usable one and never carries a read capability.
 */

/** TTL of a guarded-read signed URL: the explicit residual lifetime. */
export const SIGNED_DOWNLOAD_TTL_SECONDS =
  READ_CAPABILITY_RESIDUAL_LIFETIME_SECONDS;

/** Row shape from the file_records table used to build the response DTO. */
export interface FileRecord {
  id: string;
  tenant_id: string;
  path: string;
  file_name: string;
  mime_type: string;
  size_bytes: bigint | number;
  category: string | null;
  url: string | null;
  entity_type: string | null;
  entity_id: string | null;
  uploaded_by: string | null;
  created_at: Date;
  deleted_at: Date | null;
  /** Prisma `String?`: NULL marks a legacy pre-lifecycle row. */
  lifecycle_state?: string | null;
}

/** Narrow a stored lifecycle value; unknown text is treated as no state. */
export function lifecycleStateOf(
  record: Pick<FileRecord, 'lifecycle_state'>,
): FileLifecycleState | null {
  const value = record.lifecycle_state ?? null;
  return value && (FILE_LIFECYCLE_STATES as readonly string[]).includes(value)
    ? (value as FileLifecycleState)
    : null;
}

/**
 * Map a file row to the response DTO. When a signed URL is present the
 * response states its residual lifetime and absolute expiry (FR-010),
 * computed from `issuedAt` (the moment after the URL was minted).
 */
export function toFileResponse(
  record: FileRecord,
  signedUrl?: string,
  issuedAt: Date = new Date(),
): FileResponseDto {
  const disclosure = signedUrl ? readCapabilityDisclosure(issuedAt) : null;
  return {
    id: record.id,
    tenantId: record.tenant_id,
    path: record.path,
    filename: record.file_name,
    mimeType: record.mime_type,
    fileSize: Number(record.size_bytes),
    category: (record.category ?? FileCategory.DOCUMENT) as FileCategory,
    url: record.url ?? '',
    signedUrl,
    residualLifetimeSeconds: disclosure?.residual_lifetime_seconds ?? null,
    expiresAt: disclosure?.expires_at ?? null,
    lifecycleState: lifecycleStateOf(record),
    entityType: record.entity_type ?? undefined,
    entityId: record.entity_id ?? undefined,
    uploadedBy: record.uploaded_by,
    createdAt: record.created_at.toISOString(),
    deletedAt: record.deleted_at?.toISOString() ?? null,
  };
}

/** Storage path a guarded read signs: promoted copy for USABLE (FR-009). */
export function readablePath(record: {
  path: string;
  lifecycle_state?: string | null;
  promoted_path?: string | null;
}): string {
  return record.lifecycle_state === 'USABLE' && record.promoted_path
    ? record.promoted_path
    : record.path;
}

/**
 * FR-008/FR-009: a confirmation (first call or capability replay) never
 * yields a usable object or a read capability. A replay that finds the row
 * already promoted is refused rather than reported as usable; a legacy
 * pre-lifecycle row (NULL state) is reported with no state (open question
 * O-73-G3-1 in the stage notes).
 */
export function quarantinedConfirmation(
  response: FileResponseDto,
): FileResponseDto {
  if (response.lifecycleState === 'USABLE') {
    throw new DomainException(
      ErrorCode.FILE_NOT_USABLE,
      'A confirmation never yields a usable file',
      { reason: 'confirmation_cannot_report_usable' },
    );
  }
  return {
    ...response,
    signedUrl: undefined,
    residualLifetimeSeconds: null,
    expiresAt: null,
  };
}

/**
 * Stage-3 merge of feature 54 FR-007 and feature 73 FR-009: the read target is
 * the promoted immutable copy of a USABLE file, from either promotion record
 * (feature 54 promoted_object_ref with digest integrity, else feature 73
 * promoted_path). A staging path or a legacy row is never signed.
 */
export function signedReadTarget(
  record: Parameters<typeof resolvePromotedReadTarget>[0] & {
    promoted_path?: string | null;
  },
): { bucket?: string; path: string } | undefined {
  const promoted = resolvePromotedReadTarget(record);
  if (promoted) return promoted;
  if (record.lifecycle_state === 'USABLE' && record.promoted_path) {
    return { path: record.promoted_path };
  }
  return undefined;
}
