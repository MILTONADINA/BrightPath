import {
  ALLOWED_MIME_TYPES,
  FILE_SIZE_LIMITS,
  FileCategory,
} from '../dto/upload-url.dto';

/**
 * Feature 15 file-intake policy constants.
 *
 * OWNER-FILE-001 / OWNER-EXPORT-FILE-SUCCESSORS (decided): no uploads,
 * downloads or attachments in release 1. FR-018: a compiled-but-not-enabled
 * operation is still denied. This flag is the compiled profile switch and has
 * NO environment override; a later profile flips it only together with the
 * owner decisions listed below and its own acceptance evidence.
 */
export const FILE_OPERATIONS_ENABLED = false as boolean;

/** Every lifecycle operation the admission check recognises. */
export const FILE_LIFECYCLE_OPERATIONS = {
  RESERVE: 'file.reserve',
  REACQUIRE: 'file.reserve.reacquire',
  CONFIRM: 'file.confirm',
  SCAN_RESULT: 'file.scan-result.record',
  LEGACY_UPLOAD_URL: 'file.legacy.upload-url',
  LEGACY_CONFIRM: 'file.legacy.confirm',
  LEGACY_DELETE: 'file.legacy.delete',
} as const;

export type FileLifecycleOperation =
  (typeof FILE_LIFECYCLE_OPERATIONS)[keyof typeof FILE_LIFECYCLE_OPERATIONS];

/**
 * Private quarantine bucket the server writes reservation paths into. It is
 * never served by public URL; promotion to an immutable address is g4/F54.
 * Provision with scripts/bootstrap-file-buckets.mjs through the Storage API;
 * see docs/ops/RUNBOOKS/FILE_BUCKET_PROVISIONING.md (INV-STORAGE-030).
 */
export const FILE_QUARANTINE_BUCKET = 'file-quarantine';

/**
 * Reservation lifetime (F54 provisional): the window in which confirm accepts
 * bytes. It does NOT bound the transfer capability (INV-STORAGE-010).
 */
export const FILE_RESERVATION_TTL_SECONDS = 600;

/**
 * Supabase signed upload URLs carry a provider-fixed lifetime of 2 h that
 * `createSignedUploadUrl` cannot shorten. The capability therefore OUTLIVES
 * the reservation: its disclosed expiry is the provider's, bytes written after
 * the reservation closes are refused at confirm, and cleanup retires the
 * RESERVED object only after the last capability is dead (INV-STORAGE-010).
 */
export const PROVIDER_SIGNED_UPLOAD_LIFETIME_SECONDS = 2 * 60 * 60;

/**
 * How long after its last reservation expired a RESERVED object is retired to
 * EXPIRED (then purged by cleanup). A capability may be (re)issued up to the
 * reservation expiry, so this is at least the provider lifetime.
 */
export const ABANDONED_RESERVATION_GRACE_SECONDS =
  PROVIDER_SIGNED_UPLOAD_LIFETIME_SECONDS + 10 * 60;

/** Per-tenant open-reservation quota (feature 54 provisional planning value). */
export const FILE_TENANT_OPEN_RESERVATION_LIMIT = 50;

/**
 * Per-tenant byte quota "set by the enabling profile" (feature 54). It is
 * unset, so every reservation is refused with the typed quota code until the
 * profile supplies a value (deny by default).
 */
export const FILE_TENANT_BYTE_QUOTA = null as bigint | null;

/**
 * Content-policy version the scanner must cite. D3-FILE-SCANNER /
 * D3-FILE-FORMATS are undecided, so the policy is NOT approved: no scan result
 * can make an object USABLE until an owner-approved version replaces this.
 */
export const FILE_CONTENT_POLICY_VERSION = 'f15-content-policy-unapproved';
export const FILE_CONTENT_POLICY_APPROVED = false as boolean;

export interface FilePurposePolicy {
  maxBytes: number;
  contentTypes: readonly string[];
}

/**
 * Purpose policies. The allowed formats and sizes are owner decisions
 * (D3-FILE-FORMATS); until then the candidate table is the existing legacy
 * category table, so no new format is invented here. It is unreachable while
 * FILE_OPERATIONS_ENABLED is false.
 */
export const FILE_PURPOSE_POLICIES: Readonly<
  Record<string, FilePurposePolicy>
> = Object.freeze(
  Object.fromEntries(
    Object.values(FileCategory).map((category) => [
      category,
      Object.freeze({
        maxBytes: FILE_SIZE_LIMITS[category],
        contentTypes: Object.freeze([...ALLOWED_MIME_TYPES[category]]),
      }),
    ]),
  ),
);

export const FILE_PURPOSES: readonly string[] = Object.freeze(
  Object.keys(FILE_PURPOSE_POLICIES),
);

/** Absolute ceiling across every purpose (DTO validation bound). */
export const FILE_MAX_EXPECTED_BYTES = 50 * 1024 * 1024;
