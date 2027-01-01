import { ForbiddenException } from '@nestjs/common';
import type { Request } from 'express';
import type { AuthenticatedRequest } from '../../auth/authenticated-request.interface';
import type { ReplayView } from '../../common/interceptors/idempotency.interceptor';
import { requireLivePolicyPublisher } from './conduct-policy-publisher.helper';

/** A stored answer passes the same live grant read as a first answer. */
export const conductPolicyReplayView: ReplayView = async (
  prisma,
  tenantId,
  cached,
  context,
) => {
  const denied = () =>
    Object.assign(
      new ForbiddenException({ code: 'CONDUCT.AUTHORITY.DENIED' }),
      { provenNoEffect: true as const },
    );
  if (!context || !tenantId) throw denied();
  const req = context
    .switchToHttp()
    .getRequest<Request & AuthenticatedRequest>();
  const school = String(
    (req.body as { organization_id?: string }).organization_id,
  );
  const actor = {
    tenantId,
    principalId: String(req.user?.sub),
    sessionId: req.user?.sessionId ?? null,
    mfaVerified: false,
    impersonated: false,
  };
  await prisma.$transaction((tx) =>
    requireLivePolicyPublisher(tx, actor, school),
  );
  return cached;
};
