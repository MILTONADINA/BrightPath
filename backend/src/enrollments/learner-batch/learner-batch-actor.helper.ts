import { Request } from 'express';
import { requireTenantId } from '../../common/require-tenant-id';
import { requireActorId } from '../../common/require-actor-id';
import type { LearnerBatchActor } from './learner-batch-scope.helper';

/** Tenant and actor come only from the verified principal, never the body. */
export function learnerBatchActorOf(req: Request): LearnerBatchActor {
  return {
    tenantId: requireTenantId(req.user?.tenant_id),
    actorId: requireActorId(req.user?.sub ?? req.user?.userId),
  };
}
