import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  TypedOfflineCapability,
  hasTypedOfflineCapability,
} from '../common/capabilities/typed-offline.capabilities';

/**
 * Feature 39 FR-015: the capability each release-control catalogue operation
 * requires. The PLATFORM_ADMIN role label on the controller only selects who
 * may reach the route; it never grants the operation (a role label creates no
 * authority, CLAUDE.md rule 10). TYPED_OFFLINE_GRANTS is empty until the owner
 * decides OWNER-GRANT-001, so every operation below is denied by default.
 *
 * Emergency disable is gated too: whether it may bypass the capability (it
 * must stay available when the throttler, key registry or manifest store is
 * down) is an open question; this check is a pure in-memory lookup, so it adds
 * no dependency that could make the disable path unavailable.
 */
export const RELEASE_CONTROL_OPERATION_CAPABILITIES = {
  admit: 'release.control.admit',
  activate: 'release.control.activate',
  rollback: 'release.control.rollback',
  emergencyDisable: 'release.control.disable',
  listReceipts: 'release.control.receipts.read',
} as const satisfies Record<string, TypedOfflineCapability>;

export type ReleaseControlOperation =
  keyof typeof RELEASE_CONTROL_OPERATION_CAPABILITIES;

type CapabilityRequest = {
  /** Roles that matched the route's @Roles policy (attached by RolesGuard). */
  authorizedRoles?: readonly string[];
};

/** True when at least one route-authorized role holds the capability. */
export function releaseControlCapabilityGranted(
  roles: readonly string[] | undefined,
  capability: TypedOfflineCapability,
): boolean {
  return (roles ?? []).some((role) =>
    hasTypedOfflineCapability(role, capability),
  );
}

/**
 * FR-015: throws 403 AUTH.ROLE.INSUFFICIENT unless a route-authorized role
 * holds the operation's capability. Called after the BFF-channel check.
 */
export function requireReleaseControlCapability(
  req: CapabilityRequest,
  operation: ReleaseControlOperation,
): void {
  const capability = RELEASE_CONTROL_OPERATION_CAPABILITIES[operation];
  if (releaseControlCapabilityGranted(req.authorizedRoles, capability)) return;
  throw new DomainException(
    ErrorCode.AUTH_ROLE_INSUFFICIENT,
    'This release-control operation is not granted to the caller.',
    { capability },
  );
}
