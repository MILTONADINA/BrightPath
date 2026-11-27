import { ForbiddenException } from '@nestjs/common';
import type { RoleScopedRequest } from '../auth/roles.guard';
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
  return {
    tenantId: requireTenantId(req.user?.tenant_id),
    userId: requireActorId(req.user?.sub),
    scope,
  };
}
