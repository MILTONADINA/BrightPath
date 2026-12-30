import { type RoleScopedRequest } from '../auth/roles.guard';
import {
  requestActorId,
  requestRoleScope,
  requestTenantId,
} from '../common/request-identity';
import type { LmsForumActor } from './lms-forum-lifecycle.rows';

/** The caller, derived only from the verified JWT and the role guard. */
export function forumActorOf(req: RoleScopedRequest): LmsForumActor {
  return {
    actorId: requestActorId(req),
    tenantId: requestTenantId(req),
    roleScope: requestRoleScope(req),
    roleRows: req.authorizedRoleRows ?? [],
  };
}

/** Provisional per-principal limits (spec 68 API Requirements; LB-34). */
export const FORUM_TRANSITION_THROTTLE = { long: { limit: 20, ttl: 60_000 } };
/** Topic and reply creation. */
export const CONTRIBUTION_CREATE_THROTTLE = {
  long: { limit: 10, ttl: 60_000 },
};

export const FORUM_IDEMPOTENCY_HEADER = {
  name: 'Idempotency-Key',
  required: false,
  description: 'Replay key; the body intent_id is the durable effect key',
};

export const FORUM_CONFLICT_DOC =
  'LMS.FORUM.TRANSITION_INVALID, LMS.FORUM.VERSION_CONFLICT or ' +
  'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST';
