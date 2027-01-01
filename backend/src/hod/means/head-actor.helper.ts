import { ForbiddenException } from '@nestjs/common';
import type { Request } from 'express';
import { readSnapshot } from '../../auth-ceremonies/authorization-snapshot.helper';
import { isRequestSnapshot } from '../../auth/request-authorization-snapshot.helper';
import { requireActorId } from '../../common/require-actor-id';
import { requireTenantId } from '../../common/require-tenant-id';
import type { HeadActor } from './department-means.service';

/**
 * The verified session's own person in the server-resolved leaf school. A
 * support or impersonated session and a session without a school are refused.
 */
export function headActor(request: Pick<Request, 'user'>): HeadActor {
  const user = request.user;
  const tenantId = requireTenantId(user?.tenant_id);
  const actorId = requireActorId(user?.sub);
  const snapshot = readSnapshot(request);
  if (
    !user ||
    ('actorSub' in user && !!user.actorSub) ||
    ('impersonationSessionId' in user && !!user.impersonationSessionId) ||
    !isRequestSnapshot(snapshot) ||
    snapshot.subjectId !== actorId ||
    snapshot.principalTenantId !== tenantId ||
    !snapshot.leafSchoolId
  )
    throw new ForbiddenException('This is for the head of a department.');
  return { tenantId, organizationId: snapshot.leafSchoolId, actorId };
}
