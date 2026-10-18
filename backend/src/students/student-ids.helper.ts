import { requireActorId } from '../common/require-actor-id';
import { requireTenantId } from '../common/require-tenant-id';

type IdentityRequest = { user?: { tenant_id?: string; sub?: string } };

/** Tenant of the caller; throws 403 instead of forwarding ''. */
export const requestTenantId = (req: IdentityRequest): string =>
  requireTenantId(req.user?.tenant_id);

/** Authenticated actor of the caller; throws 401 instead of forwarding ''. */
export const requestActorId = (req: IdentityRequest): string =>
  requireActorId(req.user?.sub);
