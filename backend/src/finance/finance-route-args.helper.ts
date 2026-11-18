import type { RoleScopedRequest } from '../auth/roles.guard';
import { requireActorId } from '../common/require-actor-id';

/**
 * Shared request-argument helpers for the legacy finance controllers
 * (extracted to keep those controllers under the 150-line cap).
 */

/** Verified JWT actor; fails closed when the principal carries no `sub`. */
export const actorId = (req: RoleScopedRequest): string =>
  requireActorId(req.user?.sub);

/** Optional resolved tenant as a spread-able argument list. */
export const tenantArg = (req: RoleScopedRequest): string[] =>
  req.tenantId === undefined ? [] : [req.tenantId];
