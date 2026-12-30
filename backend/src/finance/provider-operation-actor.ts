import type { RoleScopedRequest } from '../auth/roles.guard';
import { UserRole } from '../auth/roles.decorator';
import { requireActorId } from '../common/require-actor-id';
import { requireTenantId } from '../common/require-tenant-id';
import type { ProviderOperationActor } from './provider-money-messages-identity.helper';

/**
 * Route-level role gate for feature-75 routes. It is a coarse precondition
 * only: every handler additionally requires the exact catalogue capability in
 * the target school, and no role holds one until OWNER-GRANT-001 is decided.
 */
export const PROVIDER_OPERATION_ROUTE_ROLES = [
  UserRole.ADMIN,
  UserRole.FINANCE,
  UserRole.BURSAR,
];

/** Actor, tenant and scope from the verified session only. */
export function providerOperationActorOf(
  req: RoleScopedRequest,
): ProviderOperationActor {
  return {
    tenantId: requireTenantId(req.user?.tenant_id),
    userId: requireActorId(req.user?.sub),
    roleRows: req.roleRows ?? [],
    scope: req.organizationScope ?? { tenantWide: false, organizationIds: [] },
  };
}
