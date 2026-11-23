import { ForbiddenException } from '@nestjs/common';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { requireTenantId } from '../common/require-tenant-id';
import {
  assertRequirementAdmitted,
  isRequirementAdmitted,
  operationDisabled,
  SIGNED_PROFILE_ADMITTED_REQUIREMENTS,
  type IdentityRequirementId,
  type CellOverrides,
} from './identity-requirement-gate';
import {
  PURPOSE_REQUIREMENT,
  RELATIONSHIP_PURPOSES,
  type RelationshipPurpose,
} from './learner-relationship.rules';
import type { RelationshipActorContext } from './learner-relationship-write.helper';

/**
 * FR-001: tenant, actor and school scope come only from the verified session
 * and the RolesGuard-derived scope, never from a body, query or header.
 */
export function relationshipActorContext(
  req: RoleScopedRequest,
): RelationshipActorContext {
  const tenantId = requireTenantId(req.user?.tenant_id);
  const actorUserId = req.user?.sub ?? req.user?.userId ?? null;
  if (!actorUserId || !req.organizationScope) {
    throw new ForbiddenException('This action is not permitted.');
  }
  return { tenantId, actorUserId, scope: req.organizationScope };
}

/** FR-005: a purpose is reachable only when its own row is admitted. */
export function assertRelationshipPurposeAdmitted(
  purpose: string,
  admitted: ReadonlySet<IdentityRequirementId> = SIGNED_PROFILE_ADMITTED_REQUIREMENTS,
  cellOverrides: CellOverrides = {},
): void {
  if (!(RELATIONSHIP_PURPOSES as readonly string[]).includes(purpose)) {
    throw operationDisabled();
  }
  const requirement = PURPOSE_REQUIREMENT[purpose as RelationshipPurpose];
  if (!requirement) throw operationDisabled();
  assertRequirementAdmitted(requirement, admitted, cellOverrides);
}

/**
 * The purposes whose own requirement row is admitted now. `communication`
 * owns no row here, so it is never admitted through this feature.
 */
export function admittedRelationshipPurposes(
  admitted: ReadonlySet<IdentityRequirementId> = SIGNED_PROFILE_ADMITTED_REQUIREMENTS,
  cellOverrides: CellOverrides = {},
): RelationshipPurpose[] {
  return RELATIONSHIP_PURPOSES.filter((purpose) => {
    const requirement = PURPOSE_REQUIREMENT[purpose];
    return (
      requirement !== null &&
      isRequirementAdmitted(requirement, admitted, cellOverrides)
    );
  });
}

/**
 * Routes that do not name a purpose (list, transition by id) answer the
 * disabled response before any domain read unless at least one purpose row
 * is admitted; the row's own purpose is then checked after the scoped read.
 */
export function assertAnyRelationshipPurposeAdmitted(
  admitted: ReadonlySet<IdentityRequirementId> = SIGNED_PROFILE_ADMITTED_REQUIREMENTS,
  cellOverrides: CellOverrides = {},
): void {
  if (admittedRelationshipPurposes(admitted, cellOverrides).length === 0) {
    throw operationDisabled();
  }
}
