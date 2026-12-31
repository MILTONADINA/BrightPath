import { ForbiddenException } from '@nestjs/common';
import type { SchoolCapabilityRequest } from '../auth/role-grants/school-capability.guard';
import type { ActorOrganizationScope } from './organization-scope.helper';
import { requestGrantPrincipalId } from './request-identity';

export interface SchoolGrantActor {
  tenantId: string;
  userId: string;
  scope: ActorOrganizationScope;
}

/** The actor SchoolCapabilityGuard admitted; fails closed without its scope. */
export function schoolGrantActor(
  req: SchoolCapabilityRequest,
): SchoolGrantActor {
  if (!req.tenantId || !req.organizationScope) {
    throw new ForbiddenException(
      'The capability for this operation is not granted.',
    );
  }
  return {
    tenantId: req.tenantId,
    userId: requestGrantPrincipalId(req),
    scope: req.organizationScope,
  };
}
