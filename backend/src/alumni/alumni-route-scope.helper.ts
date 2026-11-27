import type { RoleScopedRequest } from '../auth/roles.guard';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';

/** Live guarded routes pass the scope; an absent scope reaches a fail-closed service. */
export function alumniRouteScopeArgs(
  req: RoleScopedRequest,
): [] | [ActorOrganizationScope] {
  return req.organizationScope ? [req.organizationScope] : [];
}
