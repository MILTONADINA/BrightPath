import { ForbiddenException } from '@nestjs/common';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { requireActorId } from '../common/require-actor-id';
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
    actorId: requireActorId(req.user.sub),
    roles: req.authorizedRoles ?? [],
    scope: req.organizationScope,
  };
}
