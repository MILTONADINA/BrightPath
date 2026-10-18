import type { Request } from 'express';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { assertTenantWideOrganizationScope } from '../common/organization-scope.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';

export function securityOrganizationScope(
  req: Request,
): ActorOrganizationScope | undefined {
  return (req as unknown as Partial<RoleScopedRequest>).organizationScope;
}

/** Tenant-global security resources require a NULL-scoped authorizing row. */
export function assertTenantWideSecurityAuthority(req: Request): void {
  const scope = securityOrganizationScope(req);
  assertTenantWideOrganizationScope(
    scope,
    'Tenant-wide security authority is required',
  );
}
