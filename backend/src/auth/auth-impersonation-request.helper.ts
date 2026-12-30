import { UserRole } from './roles.decorator';
import type { RoleScopedRequest } from './roles.guard';
import { requireActorId } from '../common/require-actor-id';
import { requireTenantId } from '../common/require-tenant-id';
import { ForbiddenException } from '@nestjs/common';
import { bffSessionIdOf } from './bff-session-authenticator';

/** Native-only credential contract; browsers must use the session-bound variant. */
export function assertNativeElevationRequest(req: RoleScopedRequest): void {
  if (
    bffSessionIdOf(req.user) ||
    req.headers?.cookie ||
    req.headers?.origin ||
    req.headers?.['sec-fetch-site']
  )
    throw new ForbiddenException(
      'Use the browser session support-elevation contract',
    );
}

/**
 * Principal-derived inputs of the impersonation routes. Nothing here reads the
 * request body: actor and tenant come only from the verified principal
 * (feature 53 FR-004, ADR-005).
 */
export const impersonationActorId = (req: RoleScopedRequest) =>
  requireActorId(req.user.actorSub ?? req.user.sub);

export const isGlobalPlatformAdmin = (req: RoleScopedRequest) =>
  !req.user.tenant_id &&
  req.authorizedRoles?.includes(UserRole.PLATFORM_ADMIN) === true;

// A global platform administrator legitimately carries no tenant; the service
// derives the target tenant. Every other caller must present a tenant.
export const impersonationTenant = (req: RoleScopedRequest) =>
  isGlobalPlatformAdmin(req) ? undefined : requireTenantId(req.user.tenant_id);
