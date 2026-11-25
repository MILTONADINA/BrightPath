import type { RoleScopedRequest } from '../auth/roles.guard';
import { requireActorId } from '../common/require-actor-id';
import { requireTenantId } from '../common/require-tenant-id';

/**
 * Shared request-argument helpers for the legacy finance controllers
 * (extracted to keep those controllers under the 150-line cap).
 */

/** Verified JWT actor; fails closed when the principal carries no `sub`. */
export const actorId = (req: RoleScopedRequest): string =>
  requireActorId(req.user?.sub);

/**
 * Verified actor + JWT-derived tenant as one identity object. Both fail closed
 * (401 / 403) before the caller reaches any service, which is the request
 * identity contract every finance handler owes (FR-001).
 */
export const actorTenant = (
  req: RoleScopedRequest,
): { actorId: string; tenantId: string } => ({
  actorId: actorId(req),
  tenantId: requireTenantId(req.tenantId),
});

/** Optional resolved tenant as a spread-able argument list. */
export const tenantArg = (req: RoleScopedRequest): string[] =>
  req.tenantId === undefined ? [] : [req.tenantId];
