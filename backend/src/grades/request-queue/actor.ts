import { ForbiddenException } from '@nestjs/common';
import type { Request } from 'express';
import { readSnapshot } from '../../auth-ceremonies/authorization-snapshot.helper';
import { isRequestSnapshot } from '../../auth/request-authorization-snapshot.helper';
import { requireActorId } from '../../common/require-actor-id';
import { requireTenantId } from '../../common/require-tenant-id';

export interface QueueActor {
  tenantId: string;
  organizationId: string;
  actorId: string;
  sessionId: string | null;
}

type SessionUser = {
  sub?: string;
  tenant_id?: string;
  sessionId?: string;
  actorSub?: string;
  impersonationSessionId?: string;
};

export const refuse = (
  message: string,
  code = 'OPERATION_NOT_PERMITTED',
): ForbiddenException =>
  Object.assign(new ForbiddenException({ code, message }), {
    provenNoEffect: true,
  });

/** The session's own person in the server-resolved school; no support session. */
export function queueActor(request: Request): QueueActor {
  const user: SessionUser | undefined = (request as { user?: SessionUser })
    .user;
  const tenantId = requireTenantId(user?.tenant_id);
  const actorId = requireActorId(user?.sub);
  const snapshot = readSnapshot(request);
  if (
    !user ||
    user.actorSub ||
    user.impersonationSessionId ||
    !isRequestSnapshot(snapshot) ||
    snapshot.subjectId !== actorId ||
    snapshot.principalTenantId !== tenantId ||
    !snapshot.leafSchoolId
  )
    throw refuse('This is not available in this session.');
  return {
    tenantId,
    organizationId: snapshot.leafSchoolId,
    actorId,
    sessionId: user.sessionId ?? null,
  };
}
