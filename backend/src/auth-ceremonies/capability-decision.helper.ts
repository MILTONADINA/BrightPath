import type {
  Assurance,
  AuthorizationSnapshot,
} from './authorization-snapshot.helper';

/**
 * FR-001 (BP-BLUEPRINT-0100-001): authentication, principal binding and
 * authorization are three separate checks. This decision takes ONLY the
 * immutable snapshot and the operation's exact requirement: there is no
 * parameter through which a token role label, role rank or parent requirement
 * could enable the operation.
 */
export interface OperationRequirement {
  capability: string;
  tenantId: string;
  /** Exact leaf school of the resource; null means a tenant-level resource. */
  leafSchoolId: string | null;
  minimumAssurance?: Assurance;
}

export type DenialReason =
  | 'NO_PRINCIPAL'
  | 'REVOKED'
  | 'TENANT_INACTIVE'
  | 'SUBSCRIPTION_INACTIVE'
  | 'SCOPE_MISMATCH'
  | 'NO_CAPABILITY'
  | 'ASSURANCE';

export type Decision =
  { allowed: true } | { allowed: false; reason: DenialReason };

export function decideOperation(
  snapshot: AuthorizationSnapshot | undefined,
  need: OperationRequirement,
): Decision {
  if (!snapshot || !snapshot.userActive || !snapshot.tenantId) {
    return { allowed: false, reason: 'NO_PRINCIPAL' };
  }
  if (snapshot.revoked) return { allowed: false, reason: 'REVOKED' };
  if (!snapshot.tenantActive)
    return { allowed: false, reason: 'TENANT_INACTIVE' };
  if (!snapshot.subscriptionActive) {
    return { allowed: false, reason: 'SUBSCRIPTION_INACTIVE' };
  }
  if (snapshot.tenantId !== need.tenantId) {
    return { allowed: false, reason: 'SCOPE_MISMATCH' };
  }
  // A null leaf on either side is never a wildcard for the other.
  if (snapshot.leafSchoolId !== need.leafSchoolId) {
    return { allowed: false, reason: 'SCOPE_MISMATCH' };
  }
  if (!snapshot.capabilities.has(need.capability)) {
    return { allowed: false, reason: 'NO_CAPABILITY' };
  }
  if (need.minimumAssurance === 'aal2' && snapshot.assurance !== 'aal2') {
    return { allowed: false, reason: 'ASSURANCE' };
  }
  return { allowed: true };
}
