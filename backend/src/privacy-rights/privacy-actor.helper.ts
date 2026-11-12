import { ForbiddenException } from '@nestjs/common';
import { AuthUser } from '../auth/authenticated-request.interface';
import { RoleScopedRequest } from '../auth/roles.guard';
import { requireTenantId } from '../common/require-tenant-id';
import { PrivacyActor } from './privacy-rights-scope.helper';

/**
 * Builds the feature-83 actor from the verified principal and the scope the
 * RolesGuard derived from the route-authorizing role rows. Nothing comes from
 * the request body. A missing scope fails closed.
 */
export function privacyActor(
  user: AuthUser,
  req: RoleScopedRequest,
): PrivacyActor {
  const scope = req.organizationScope;
  if (!scope)
    throw new ForbiddenException('No authorizing scope for this operation');
  return {
    tenantId: requireTenantId(user.tenant_id),
    userId: user.sub,
    scope,
  };
}
