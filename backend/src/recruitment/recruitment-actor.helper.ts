import { ForbiddenException } from '@nestjs/common';
import { requireRequestSnapshot } from '../auth/request-authorization-snapshot.helper';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { isImpersonatedRequest } from '../common/request-identity';
import { requireActorId } from '../common/require-actor-id';
import { requireTenantId } from '../common/require-tenant-id';
import type { RequisitionActor } from './recruitment-requisition-model.helper';

/**
 * The acting staff user, tenant and school scope of a recruitment request.
 * Tenant and user come from the verified session; the school scope from the
 * role rows. A caller with no school scope is refused before any read.
 */
export function recruitmentActorOf(req: RoleScopedRequest): RequisitionActor {
  const scope = req.organizationScope;
  if (!scope || (!scope.tenantWide && scope.organizationIds.length === 0)) {
    throw new ForbiddenException('Recruitment organization scope is required');
  }
  const userId = requireActorId(req.user?.sub);
  return {
    tenantId: requireTenantId(req.user?.tenant_id),
    userId,
    scope,
    ...(secondFactorProven(req, userId) ? { secondFactorVerified: true } : {}),
    ...(isImpersonatedRequest(req) ? { impersonated: true } : {}),
    ...(req.user?.sessionId ? { sessionId: req.user.sessionId } : {}),
  };
}

/** True only when this session's one snapshot proved a second factor. */
function secondFactorProven(req: RoleScopedRequest, userId: string): boolean {
  try {
    const snapshot = requireRequestSnapshot(req);
    return snapshot.subjectId === userId && snapshot.mfa.sessionProven === true;
  } catch {
    return false;
  }
}
