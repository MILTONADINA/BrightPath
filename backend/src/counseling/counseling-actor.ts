import { requireActorId } from '../common/require-actor-id';
import { requireTenantId } from '../common/require-tenant-id';

export interface CounselingActor {
  tenantId: string;
  actorId: string;
}

/**
 * The verified caller of a counseling request. Tenant and actor come only from
 * the verified JWT (never the body); both fail closed when absent.
 */
export function counselingActor(req: {
  user?: { sub?: string; tenant_id?: string };
}): CounselingActor {
  return {
    tenantId: requireTenantId(req.user?.tenant_id),
    actorId: requireActorId(req.user?.sub),
  };
}
