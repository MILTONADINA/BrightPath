import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-codes';

/**
 * Feature 15 (durable process) capabilities for release activation,
 * announcement versions and message versions.
 *
 * Deny by default. OWNER-GRANT-001 (which roles hold which capability) is
 * undecided, and LB-10 (signed release-authority identities and quorum) is not
 * accepted, so every grant list below is EMPTY. A role label, role rank or
 * wildcard never creates authority here (CLAUDE.md rule 10). Granting a
 * capability is an owner decision recorded by editing this table in a
 * reviewed change, never an environment switch.
 *
 * Two separate checks apply to each comms operation:
 *  1. admission: the active release profile must admit the operation
 *     (FR-018, LB-07-COMMS). No profile admits announcements or message
 *     edit/retract, so the admitted set is EMPTY and a compiled operation is
 *     still denied before any domain read.
 *  2. capability: the caller must hold the capability at the same scope.
 */
export const DURABLE_PROCESS_RELEASE_COMMS_CAPABILITIES = {
  RELEASE_ACTIVATION_TRANSITION: 'release.activation.transition',
  RELEASE_ACTIVATION_READ: 'release.activation.read',
  ANNOUNCEMENT_PUBLISH: 'announcement.publish',
  ANNOUNCEMENT_CORRECT: 'announcement.correct',
  ANNOUNCEMENT_WITHDRAW: 'announcement.withdraw',
  ANNOUNCEMENT_HISTORY_READ: 'announcement.history.read',
  MESSAGE_EDIT: 'message.edit',
  MESSAGE_RETRACT: 'message.retract',
  MESSAGE_HISTORY_READ: 'message.history.read',
} as const;

export type DurableProcessReleaseCommsCapability =
  (typeof DURABLE_PROCESS_RELEASE_COMMS_CAPABILITIES)[keyof typeof DURABLE_PROCESS_RELEASE_COMMS_CAPABILITIES];

const CAP = DURABLE_PROCESS_RELEASE_COMMS_CAPABILITIES;

/** Role grants per capability. EMPTY = nobody (OWNER-GRANT-001, LB-10). */
export const DURABLE_PROCESS_RELEASE_COMMS_GRANTS: Readonly<
  Record<DurableProcessReleaseCommsCapability, readonly string[]>
> = Object.freeze({
  [CAP.RELEASE_ACTIVATION_TRANSITION]: Object.freeze([]),
  [CAP.RELEASE_ACTIVATION_READ]: Object.freeze([]),
  [CAP.ANNOUNCEMENT_PUBLISH]: Object.freeze([]),
  [CAP.ANNOUNCEMENT_CORRECT]: Object.freeze([]),
  [CAP.ANNOUNCEMENT_WITHDRAW]: Object.freeze([]),
  [CAP.ANNOUNCEMENT_HISTORY_READ]: Object.freeze([]),
  [CAP.MESSAGE_EDIT]: Object.freeze([]),
  [CAP.MESSAGE_RETRACT]: Object.freeze([]),
  [CAP.MESSAGE_HISTORY_READ]: Object.freeze([]),
});

/**
 * Comms operations the active release profile admits (FR-018). EMPTY:
 * FIRST_SCHOOL_PORTAL_V1 keeps announcements disabled (LB-07-COMMS) and message
 * edit/retract are full-scope rows. Release-activation operations are control
 * prerequisites and are not profile-admitted here; they are gated by the
 * release-authority capability and the signed-authority verifier instead.
 */
export const DURABLE_PROCESS_COMMS_ADMITTED_OPERATIONS: ReadonlySet<DurableProcessReleaseCommsCapability> =
  new Set<DurableProcessReleaseCommsCapability>();

/** True only when an explicit, non-empty grant names one of the caller roles. */
export function holdsDurableProcessCapability(
  capability: DurableProcessReleaseCommsCapability,
  callerRoles: readonly string[] | undefined,
): boolean {
  const granted = DURABLE_PROCESS_RELEASE_COMMS_GRANTS[capability];
  if (!granted || granted.length === 0) return false;
  if (!callerRoles || callerRoles.length === 0) return false;
  const roles = new Set(callerRoles.map((role) => role.toLowerCase()));
  return granted.some((role) => roles.has(role.toLowerCase()));
}

/** Release admission for a comms operation; runs before any domain read. */
export function assertDurableCommsOperationAdmitted(
  capability: DurableProcessReleaseCommsCapability,
): void {
  if (!DURABLE_PROCESS_COMMS_ADMITTED_OPERATIONS.has(capability)) {
    throw new DomainException(
      ErrorCode.RELEASE_OPERATION_DISABLED,
      'This operation is not enabled in the active release profile.',
      { operation: capability },
    );
  }
}

/** Capability check. The denial carries the operation id only, no payload. */
export function assertDurableProcessCapability(
  capability: DurableProcessReleaseCommsCapability,
  callerRoles: readonly string[] | undefined,
): void {
  if (!holdsDurableProcessCapability(capability, callerRoles)) {
    throw new DomainException(
      ErrorCode.OPERATION_NOT_PERMITTED,
      'You are not authorized to perform this operation.',
      { operation: capability },
    );
  }
}

/** Admission first (no domain read on a disabled operation), then capability. */
export function authorizeDurableCommsOperation(
  capability: DurableProcessReleaseCommsCapability,
  callerRoles: readonly string[] | undefined,
): void {
  assertDurableCommsOperationAdmitted(capability);
  assertDurableProcessCapability(capability, callerRoles);
}
