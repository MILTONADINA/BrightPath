import { ForbiddenException } from '@nestjs/common';
import type { AuthenticatedRequest } from '../../auth/authenticated-request.interface';
import { requireRequestSnapshot } from '../../auth/request-authorization-snapshot.helper';
import { requireActorId } from '../../common/require-actor-id';
import { requireTenantId } from '../../common/require-tenant-id';
import { isImpersonatedRequest } from '../../common/request-identity';
import { COMM_CAPABILITY_NOT_GRANTED } from '../outbox/comm-capability-grants';

/**
 * features/feature-09 FR-024.b. The caller of a moderation route, from the
 * session only. A support session holds nothing. `proof` is `[true]` only when
 * this request's session carries a current second factor, else empty.
 */
export function moderationCaller(req: AuthenticatedRequest): {
  tenantId: string;
  actorId: string;
  proof: [] | [true];
} {
  if (isImpersonatedRequest(req)) {
    throw new ForbiddenException(COMM_CAPABILITY_NOT_GRANTED);
  }
  const tenantId = requireTenantId(req.user?.tenant_id);
  const actorId = requireActorId(req.user?.sub);
  return {
    tenantId,
    actorId,
    proof: secondFactorProven(req, actorId) ? [true] : [],
  };
}

export function secondFactorProven(request: object, actorId: string): boolean {
  try {
    const snapshot = requireRequestSnapshot(request);
    return (
      snapshot.subjectId === actorId && snapshot.mfa.sessionProven === true
    );
  } catch {
    return false;
  }
}
