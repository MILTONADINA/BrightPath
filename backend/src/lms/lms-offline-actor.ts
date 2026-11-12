import { requireActorId } from '../common/require-actor-id';
import { requireTenantId } from '../common/require-tenant-id';

export interface LmsOfflineActor {
  tenantId: string;
  actorId: string;
}

/**
 * The verified caller. Tenant and actor come only from the verified JWT
 * (never the body); both fail closed when absent.
 */
export function lmsOfflineActor(req: {
  user?: { sub?: string; tenant_id?: string };
}): LmsOfflineActor {
  return {
    tenantId: requireTenantId(req.user?.tenant_id),
    actorId: requireActorId(req.user?.sub),
  };
}
