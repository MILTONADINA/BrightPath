import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

/** File states (spec Key Entities). Default for a confirmed row: QUARANTINED. */
export const FILE_LIFECYCLE_STATES = [
  'RESERVED',
  'QUARANTINED',
  'SCAN_PENDING',
  'USABLE',
  'REJECTED',
  'EXPIRED',
  'CLEANUP_PENDING',
  'PURGED',
  'CONFLICT',
] as const;
export type FileLifecycleState = (typeof FILE_LIFECYCLE_STATES)[number];

/**
 * Allowed transitions. Confirmation lands only in QUARANTINED (FR-004);
 * QUARANTINED -> SCAN_PENDING happens only through promotion with a matching
 * digest (FR-005/FR-006); only a scan moves SCAN_PENDING -> USABLE. Nothing
 * ever leaves CONFLICT except cleanup: a conflict is resolved by re-upload
 * through a new reservation, never by making the staging version usable.
 */
const TRANSITIONS: Readonly<
  Record<FileLifecycleState, readonly FileLifecycleState[]>
> = {
  RESERVED: ['QUARANTINED', 'EXPIRED'],
  QUARANTINED: ['SCAN_PENDING', 'CONFLICT', 'REJECTED', 'CLEANUP_PENDING'],
  SCAN_PENDING: ['USABLE', 'REJECTED', 'CONFLICT'],
  // A USABLE object whose promoted bytes no longer match goes to CONFLICT.
  USABLE: ['CLEANUP_PENDING', 'CONFLICT'],
  REJECTED: ['CLEANUP_PENDING'],
  EXPIRED: ['CLEANUP_PENDING'],
  CLEANUP_PENDING: ['PURGED'],
  PURGED: [],
  CONFLICT: ['CLEANUP_PENDING'],
};

export function isFileLifecycleState(
  value: unknown,
): value is FileLifecycleState {
  return (
    typeof value === 'string' &&
    (FILE_LIFECYCLE_STATES as readonly string[]).includes(value)
  );
}

export function canTransitionFile(
  from: FileLifecycleState,
  to: FileLifecycleState,
): boolean {
  return TRANSITIONS[from].includes(to);
}

export function assertFileTransition(
  from: string,
  to: FileLifecycleState,
): void {
  if (!isFileLifecycleState(from) || !canTransitionFile(from, to)) {
    throw new DomainException(
      ErrorCode.FILE_STATE_INVALID,
      'The file is not in a state that permits this step.',
      { from: isFileLifecycleState(from) ? from : 'UNKNOWN', to },
    );
  }
}

/** Exact school-leaf scope of every lifecycle query (service_role bypasses RLS). */
export interface FileLifecycleScope {
  tenantId: string;
  organizationId: string;
  actorId: string;
  roles: readonly string[];
}
