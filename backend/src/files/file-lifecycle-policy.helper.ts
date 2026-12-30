/**
 * BPB-PROVIDER-CUSTODY - pure quarantine-first storage lifecycle policy.
 *
 * RESERVED -> QUARANTINED (confirm exact bytes) -> USABLE | REJECTED
 * (separately authorized scan over an independently proved immutable
 * promoted version) -> attach (separately authorized, USABLE only).
 *
 * No Prisma, no Nest, no storage SDK: callers pass the facts they read.
 * Spec: features/feature-73-provider-custody.md FR-008..FR-010, US-73.3.
 */

import { SIGNED_URL_MAX_TTL_SECONDS } from '../storage/signed-url-lifetime.helper';

export const FILE_LIFECYCLE_STATES = [
  'RESERVED',
  'QUARANTINED',
  'USABLE',
  'REJECTED',
] as const;
export type FileLifecycleState = (typeof FILE_LIFECYCLE_STATES)[number];

export type FileTransition = 'confirm' | 'promote' | 'reject' | 'attach';

/** Allowed transitions; anything else is refused (FR-008). */
const TRANSITIONS: Record<
  FileTransition,
  { from: FileLifecycleState[]; to: FileLifecycleState | null }
> = {
  confirm: { from: ['RESERVED'], to: 'QUARANTINED' },
  promote: { from: ['QUARANTINED'], to: 'USABLE' },
  reject: { from: ['QUARANTINED'], to: 'REJECTED' },
  // attach does not change state; it requires USABLE.
  attach: { from: ['USABLE'], to: null },
};

export type FileLifecycleRefusal =
  | 'transition_not_allowed'
  | 'hash_missing'
  | 'hash_mismatch'
  | 'version_not_immutable'
  | 'version_mismatch'
  | 'scan_not_clean'
  | 'resumable_transfer_unavailable';

export const FILE_NOT_USABLE_CODE = 'FILE.LIFECYCLE.NOT_USABLE';

/** Facts about the promoted object as independently read from storage. */
export interface PromotedObjectFacts {
  /** Hash computed by the backend over the promoted bytes (never the client). */
  sha256: string | null;
  /** Provider object version id/eTag of the promoted object. */
  version: string | null;
  /** True only when the issuing capability cannot write the promoted address. */
  immutable: boolean;
}

export interface FileLifecycleFacts {
  state: FileLifecycleState;
  confirmed_hash: string | null;
  confirmed_version: string | null;
}

/** Next state for an allowed transition, or a refusal. */
export function nextState(
  from: FileLifecycleState,
  transition: FileTransition,
): FileLifecycleState | FileLifecycleRefusal {
  const rule = TRANSITIONS[transition];
  if (!rule.from.includes(from)) return 'transition_not_allowed';
  return rule.to ?? from;
}

/**
 * FR-009: promotion to USABLE requires a clean scan of the immutable promoted
 * version whose backend-computed hash and version equal those confirmed. A
 * staging overwrite or capability replay therefore leaves the row QUARANTINED
 * (the caller then records a REJECTED transition or keeps it quarantined).
 */
export function promotionRefusal(
  file: FileLifecycleFacts,
  promoted: PromotedObjectFacts,
  scanClean: boolean,
): FileLifecycleRefusal | null {
  const next = nextState(file.state, 'promote');
  if (next !== 'USABLE') return 'transition_not_allowed';
  if (!file.confirmed_hash || !promoted.sha256) return 'hash_missing';
  if (!promoted.immutable) return 'version_not_immutable';
  if (file.confirmed_hash !== promoted.sha256) return 'hash_mismatch';
  if (file.confirmed_version && promoted.version !== file.confirmed_version) {
    return 'version_mismatch';
  }
  if (!scanClean) return 'scan_not_clean';
  return null;
}

/** FR-008: only a USABLE object may be attached. */
export function attachRefusal(
  file: FileLifecycleFacts,
): FileLifecycleRefusal | null {
  return nextState(file.state, 'attach') === 'USABLE'
    ? null
    : 'transition_not_allowed';
}

/** Only USABLE bytes may be served to a reader (FR-010 with FR-008). */
export function readable(state: FileLifecycleState): boolean {
  return state === 'USABLE';
}

/**
 * FR-009: resumable/TUS transfer stays unavailable while API-FILE-002 is open.
 */
export const RESUMABLE_TRANSFER_AVAILABLE = false as boolean;

/**
 * FR-010: residual lifetime of a read capability. Download re-checks current
 * authority on every request; a signed read URL issued after that check stays
 * valid for at most this many seconds (the existing guarded-read TTL, made
 * explicit here and consumed by files-storage.service) and cannot be recalled. No path recalls
 * buffered, in-flight or delivered bytes.
 */
export const READ_CAPABILITY_RESIDUAL_LIFETIME_SECONDS =
  SIGNED_URL_MAX_TTL_SECONDS;

/** The residual-lifetime statement surfaced with each issued read URL. */
export function readCapabilityDisclosure(issuedAt: Date): {
  expires_at: string;
  residual_lifetime_seconds: number;
  recallable: false;
} {
  return {
    expires_at: new Date(
      issuedAt.getTime() + READ_CAPABILITY_RESIDUAL_LIFETIME_SECONDS * 1000,
    ).toISOString(),
    residual_lifetime_seconds: READ_CAPABILITY_RESIDUAL_LIFETIME_SECONDS,
    recallable: false,
  };
}
