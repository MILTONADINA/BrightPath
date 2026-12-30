import { ForbiddenException } from '@nestjs/common';
import { requireRequestSnapshot } from '../auth/request-authorization-snapshot.helper';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { requestGrantPrincipalId } from '../common/request-identity';
import { requireTenantId } from '../common/require-tenant-id';
import type { CohortExportActor } from './cohort-export-ports';

export type CohortExportHttpRequest = AuthenticatedRequest & {
  organizationScope?: ActorOrganizationScope;
};

/**
 * Build the export actor from the guarded request. Fails closed when RolesGuard did not
 * attach an organization scope: a missing scope is never read as tenant-wide.
 */
export function cohortExportActor(
  req: CohortExportHttpRequest,
): CohortExportActor {
  if (!req.organizationScope) {
    throw new ForbiddenException('No organization scope for this caller');
  }
  return {
    tenantId: requireTenantId(req.user.tenant_id),
    // Refuses an impersonated session: export grants are never lent.
    actorId: requestGrantPrincipalId(req),
    roles: req.authorizedRoles ?? [],
    scope: req.organizationScope,
    ...(secondFactorProven(req) ? { secondFactorVerified: true } : {}),
  };
}

/** True only when this session's one snapshot proved a second factor. */
function secondFactorProven(req: CohortExportHttpRequest): boolean {
  try {
    const snapshot = requireRequestSnapshot(req);
    return (
      snapshot.subjectId === req.user.sub && snapshot.mfa.sessionProven === true
    );
  } catch {
    return false;
  }
}
