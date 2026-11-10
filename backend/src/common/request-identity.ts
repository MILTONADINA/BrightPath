import type { ActorOrganizationScope } from './organization-scope.helper';
import { requireActorId } from './require-actor-id';
import { requireTenantId } from './require-tenant-id';

type IdentityRequest = {
  user?: { sub?: string | null; tenant_id?: string | null };
};

/** Acting user of the request, or 401. Never coerced to ''. */
export function requestActorId(req: IdentityRequest): string {
  return requireActorId(req.user?.sub);
}

/** Tenant of the request, or 403. Never coerced to ''. */
export function requestTenantId(req: IdentityRequest): string {
  return requireTenantId(req.user?.tenant_id);
}

/** School scope the route's role rows authorize (RolesGuard); absent means no authority. */
export function requestRoleScope(req: {
  organizationScope?: ActorOrganizationScope;
}): ActorOrganizationScope {
  return req.organizationScope ?? { tenantWide: false, organizationIds: [] };
}
