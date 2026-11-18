import { ForbiddenException } from '@nestjs/common';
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

type GrantIdentityRequest = {
  user?: {
    sub?: string | null;
    actorSub?: string | null;
    impersonationSessionId?: string | null;
  };
};

/** True when the authenticated subject is acting as another user. */
export function isImpersonatedRequest(req: GrantIdentityRequest): boolean {
  return Boolean(req.user?.actorSub || req.user?.impersonationSessionId);
}

/**
 * The principal whose role grants (OWNER-GRANT-001) decide this request, or
 * 403 while impersonating. The strategy sets `sub` to the IMPERSONATED user,
 * so reading grants by `sub` would lend the target's grants to the
 * impersonator (and defeat preparer != approver). Impersonation is absent in
 * release 1 (FR-016): refused, never resolved by reading either subject.
 */
export function requestGrantPrincipalId(req: GrantIdentityRequest): string {
  if (isImpersonatedRequest(req)) {
    throw new ForbiddenException(
      'Role-grant authority is not available while impersonating.',
    );
  }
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
