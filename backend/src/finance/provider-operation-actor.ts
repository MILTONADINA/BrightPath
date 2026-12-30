import type { RoleScopedRequest } from '../auth/roles.guard';
import { UserRole } from '../auth/roles.decorator';
import { requireRequestSnapshot } from '../auth/request-authorization-snapshot.helper';
import { requestGrantPrincipalId } from '../common/request-identity';
import { requireTenantId } from '../common/require-tenant-id';
import type { ProviderOperationActor } from './provider-money-messages-identity.helper';

/**
 * Route-level role door of feature-75 routes. It is a coarse precondition only:
 * a person it refuses passes the grant door the handler declares, and every
 * handler then requires the exact capability in the target school.
 */
export const PROVIDER_OPERATION_ROUTE_ROLES = [
  UserRole.ADMIN,
  UserRole.FINANCE,
  UserRole.BURSAR,
];

/** True only when this session's one snapshot proved a second factor. */
function secondFactorProven(req: RoleScopedRequest): boolean {
  try {
    const snapshot = requireRequestSnapshot(req);
    return (
      snapshot.subjectId === req.user?.sub &&
      snapshot.mfa.sessionProven === true
    );
  } catch {
    return false;
  }
}

/**
 * Actor, tenant and scope from the verified session only. Impersonation is
 * refused: preparer and approver must be two real people.
 */
export function providerOperationActorOf(
  req: RoleScopedRequest,
): ProviderOperationActor {
  return {
    tenantId: requireTenantId(req.user?.tenant_id),
    userId: requestGrantPrincipalId(req),
    roleRows: req.roleRows ?? [],
    scope: req.organizationScope ?? { tenantWide: false, organizationIds: [] },
    ...(secondFactorProven(req) ? { secondFactorVerified: true } : {}),
  };
}
