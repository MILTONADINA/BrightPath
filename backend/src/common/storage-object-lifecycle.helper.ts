import { DomainException } from './errors/domain.exception';
import { ErrorCode } from './errors/error-codes';
import {
  UX_STORAGE_STATES,
  canTransition,
  resumeOffered,
  storageStateLabelKey,
  uploadsEnabled,
  type UxStorageState,
} from './ux/ux-draft-file.helper';

/**
 * Feature 40 FR-006 / FR-007 (BP-UX-DRAFT-FILE-001): storage lifecycle state.
 *
 * Spec, API Requirements: "Storage lifecycle state | storage-object.ts |
 * quarantined, scanned, authorized, attached are distinct states". An object
 * is never reported ATTACHED before it was quarantined, scanned clean and
 * authorized for its use, in that order. The state is DERIVED from recorded
 * facts, never taken from a client or a single "attached" flag: a fact that is
 * missing, malformed or out of order is not credited, so a claimed attachment
 * without its prerequisites reports the last proven state and is flagged
 * inconsistent (fail closed).
 *
 * FR-007: in FIRST_SCHOOL_PORTAL_V1 uploads are not enabled (OWNER-FILE-001);
 * `assertStorageUploadAdmitted` is the denial path and no upload profile
 * exists, so every profile is refused today.
 *
 * Pure: no Prisma, no clock, no storage client.
 */

export const STORAGE_LIFECYCLE_STATES = UX_STORAGE_STATES;
export type StorageLifecycleState = UxStorageState;

/** The first-cohort release profile (features/README.md). */
export const FIRST_SCHOOL_PORTAL_V1 = 'FIRST_SCHOOL_PORTAL_V1';

export type StorageScanVerdict =
  'PENDING' | 'CLEAN' | 'INFECTED' | 'UNSCANNABLE';

export interface StorageObjectLifecycleFacts {
  /** Transfer progress as observed by the server. */
  transfer: {
    bytes_received: number;
    bytes_expected: number | null;
    /** Resume protocol in use, offered only if proven. */
    protocol: string | null;
  };
  /** ISO time the bytes entered quarantine (not yet usable). */
  quarantined_at: string | null;
  scan: {
    verdict: StorageScanVerdict;
    scanned_at: string | null;
    /** Digest of the scanner/ruleset version that produced the verdict. */
    scanner_digest: string | null;
  } | null;
  /** Server authorization of this object for one named use. */
  use_authorization: {
    operation_id: string;
    authorized_at: string;
  } | null;
  /** ISO time the object was bound to its record. */
  attached_at: string | null;
}

export interface StorageLifecycleReport {
  state: StorageLifecycleState;
  /** User-facing label key; only ATTACHED says attached. */
  label_key: string;
  attached: boolean;
  /** Integer 0..100 while transferring; null when unknown or past transfer. */
  progress_percent: number | null;
  resume_offered: boolean;
  /** A later fact was recorded without its prerequisites. */
  inconsistent: boolean;
}

const DIGEST = /^[a-f0-9]{64}$/;

function instant(value: string | null | undefined): number | null {
  if (typeof value !== 'string' || value.length === 0) return null;
  const t = Date.parse(value);
  return Number.isFinite(t) ? t : null;
}

/** Derive the lifecycle state from recorded facts, crediting only in order. */
export function deriveStorageLifecycleState(f: StorageObjectLifecycleFacts): {
  state: StorageLifecycleState;
  inconsistent: boolean;
} {
  const verdict = f.scan?.verdict;
  if (verdict === 'INFECTED' || verdict === 'UNSCANNABLE') {
    return { state: 'REJECTED', inconsistent: f.attached_at !== null };
  }
  const later = (): boolean =>
    f.scan !== null || f.use_authorization !== null || f.attached_at !== null;

  const quarantined = instant(f.quarantined_at);
  if (quarantined === null)
    return { state: 'UPLOADING', inconsistent: later() };

  const scanned = instant(f.scan?.scanned_at);
  const scanProven =
    verdict === 'CLEAN' &&
    scanned !== null &&
    scanned >= quarantined &&
    DIGEST.test(f.scan?.scanner_digest ?? '');
  if (!scanProven) {
    return {
      state: 'QUARANTINED',
      // A CLEAN verdict that cannot be credited (no time, out of order, no
      // scanner digest) is a recorded fact without its proof.
      inconsistent:
        verdict === 'CLEAN' ||
        f.use_authorization !== null ||
        f.attached_at !== null,
    };
  }

  const authorized = instant(f.use_authorization?.authorized_at);
  const authProven =
    !!f.use_authorization?.operation_id &&
    authorized !== null &&
    authorized >= (scanned as number);
  if (!authProven) {
    return {
      state: 'SCANNED',
      inconsistent: f.use_authorization !== null || f.attached_at !== null,
    };
  }

  const attached = instant(f.attached_at);
  if (attached === null || attached < (authorized as number)) {
    return { state: 'AUTHORIZED', inconsistent: f.attached_at !== null };
  }
  return { state: 'ATTACHED', inconsistent: false };
}

/** The server-supplied report a client renders; it never claims more. */
export function reportStorageObject(
  f: StorageObjectLifecycleFacts,
): StorageLifecycleReport {
  const { state, inconsistent } = deriveStorageLifecycleState(f);
  const expected = f.transfer.bytes_expected;
  const received = f.transfer.bytes_received;
  const progress =
    state === 'UPLOADING' &&
    typeof expected === 'number' &&
    expected > 0 &&
    received >= 0
      ? Math.min(100, Math.floor((received / expected) * 100))
      : null;
  return {
    state,
    label_key: storageStateLabelKey(state),
    attached: state === 'ATTACHED',
    progress_percent: progress,
    resume_offered: state === 'UPLOADING' && resumeOffered(f.transfer.protocol),
    inconsistent,
  };
}

/** Guarded single-step transition; illegal steps are programming errors. */
export function advanceStorageLifecycle(
  from: StorageLifecycleState,
  to: StorageLifecycleState,
): StorageLifecycleState {
  if (!canTransition(from, to)) {
    throw new TypeError(
      `Illegal storage lifecycle transition ${from} -> ${to}`,
    );
  }
  return to;
}

/**
 * FR-007 denial path: uploads are refused unless the active release profile
 * enables them. No profile does (OWNER-FILE-001 keeps V1 upload-free).
 */
export function assertStorageUploadAdmitted(profile: string): void {
  if (!uploadsEnabled(profile)) {
    throw new DomainException(
      ErrorCode.OPERATION_NOT_PERMITTED,
      'File uploads are not available.',
    );
  }
}
