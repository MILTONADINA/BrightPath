import { ForbiddenException } from '@nestjs/common';
import type { RelationshipPurpose } from '../../identity/learner-relationship.rules';

/**
 * Feature 21 capability vocabulary (spec "API Requirements"). Role labels,
 * rank or wildcards never create authority (CLAUDE.md rule 10, RBAC.md).
 *
 * OWNER-GRANT-001 (which role or relationship receives which capability) is
 * undecided, so the grant table is EMPTY and every capability is denied by
 * default. Granting is an owner decision recorded in a reviewed change, not a
 * runtime or environment switch.
 */
export const IDENTITY_CAPABILITIES = [
  'invitation.issue',
  'invitation.revoke',
  'account.status.transition',
  'identity.authority.transition',
  'identity.principal.bind',
  // US-21.4 / FR-027 (a), LB-06-F08: record or confirm operator-assisted
  // old-channel evidence for ANOTHER principal's contact change. The caller's
  // own change is self-scoped and needs no capability.
  'identity.contact.operator_assist',
  'relationship.guardian.write',
  'relationship.payer.write',
  'relationship.sponsor.write',
  'relationship.pickup.write',
  'relationship.emergency_contact.write',
  'relationship.communication.write',
  'relationship.read',
] as const;
export type IdentityCapability = (typeof IDENTITY_CAPABILITIES)[number];

/** Role -> capabilities. Empty until OWNER-GRANT-001 is decided. */
export const IDENTITY_CAPABILITY_GRANTS: Readonly<
  Record<string, readonly IdentityCapability[]>
> = Object.freeze({});

export function relationshipWriteCapability(
  purpose: RelationshipPurpose,
): IdentityCapability {
  return `relationship.${purpose}.write` as IdentityCapability;
}

/** True only when one of the actor's live roles is granted the capability. */
export function rolesGrantIdentityCapability(
  roles: readonly string[],
  capability: IdentityCapability,
  grants: Readonly<
    Record<string, readonly IdentityCapability[]>
  > = IDENTITY_CAPABILITY_GRANTS,
): boolean {
  return roles.some((role) => {
    if (!Object.prototype.hasOwnProperty.call(grants, role)) return false;
    return grants[role].includes(capability);
  });
}

export function assertIdentityCapability(
  roles: readonly string[],
  capability: IdentityCapability,
  grants?: Readonly<Record<string, readonly IdentityCapability[]>>,
): void {
  if (!rolesGrantIdentityCapability(roles, capability, grants)) {
    throw new ForbiddenException('This action is not permitted.');
  }
}
