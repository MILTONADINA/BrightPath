import type { AdmissionRequest } from '../release-authority/runtime-operation-admission.helper';
import type { RelationshipReleaseGate } from './learner-relationships-release.guard';

/**
 * P3 build step 4 (matrix row G-10): issuing a guardian invitation is a
 * guardian relationship write, so it answers the release gate twice before any
 * relationship or invitation read: the guardian purpose row must be admitted
 * (FR-005) and the inviter must hold `relationship.guardian.write` at the named
 * school (OWNER-GRANT-001; staging-only grants under Q-09). A role label, rank
 * or wildcard never creates that authority.
 */
export const GUARDIAN_INVITATION_PURPOSE = 'guardian';

export function authorizeGuardianInvitationIssue(
  gate: RelationshipReleaseGate,
  roles: readonly string[],
  request: AdmissionRequest | undefined,
): void {
  gate.purpose(GUARDIAN_INVITATION_PURPOSE, request);
  gate.capability(roles, 'relationship.guardian.write');
}

/**
 * Acceptance re-check for a guardian invitation: the purpose row must still be
 * admitted when the party is bound, so a withdrawal of the release cannot
 * leave an already-issued invitation able to widen access. Never throws: the
 * caller folds a false result into the one generic refusal.
 */
export function guardianInvitationAdmitted(
  gate: RelationshipReleaseGate,
  request: AdmissionRequest | undefined,
): boolean {
  try {
    gate.purpose(GUARDIAN_INVITATION_PURPOSE, request);
    return true;
  } catch {
    return false;
  }
}
