import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { requestGrantPrincipalId } from '../common/request-identity';
import { requireTenantId } from '../common/require-tenant-id';
import { requireCounselingScope } from './counseling-organization-scope.helper';

export interface CounselingActor {
  tenantId: string;
  actorId: string;
}

/**
 * The verified caller of a counseling request. Tenant and actor come only from
 * the verified JWT (never the body); both fail closed when absent, and an
 * impersonated request is refused (403), so no grant of the target is lent.
 */
export function counselingActor(req: {
  user?: {
    sub?: string;
    tenant_id?: string;
    actorSub?: string;
    impersonationSessionId?: string;
  };
}): CounselingActor {
  return {
    tenantId: requireTenantId(req.user?.tenant_id),
    actorId: requestGrantPrincipalId(req),
  };
}

/**
 * The verified caller plus the school scope CounselingCapabilityGuard set from
 * the schools where the route's counseling capability is held (FR-007). Fails
 * closed (403) when no such scope reached the handler.
 */
export function counselingScopedActor(req: {
  user?: { sub?: string; tenant_id?: string };
  organizationScope?: ActorOrganizationScope;
}): CounselingActor & { scope: ActorOrganizationScope } {
  return {
    ...counselingActor(req),
    scope: requireCounselingScope(req.organizationScope),
  };
}
