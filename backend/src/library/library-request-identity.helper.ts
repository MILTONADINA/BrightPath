import { requireActorId } from '../common/require-actor-id';
import { requireTenantId } from '../common/require-tenant-id';

/** Minimal shape of an authenticated request; both ids may be absent. */
interface IdentityRequest {
  user?: { tenant_id?: string | null; sub?: string | null };
}

/** Fail closed (403) when the request carries no tenant. */
export const tenantIdOf = (req: IdentityRequest): string =>
  requireTenantId(req.user?.tenant_id);

/** Fail closed (401) when the request carries no actor. */
export const actorIdOf = (req: IdentityRequest): string =>
  requireActorId(req.user?.sub);
