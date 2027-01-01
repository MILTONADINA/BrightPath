import { ForbiddenException } from '@nestjs/common';
import type { RoleScopedRequest } from '../auth/roles.guard';
import type { ReplayView } from '../common/interceptors/idempotency.interceptor';
import { TRANSCRIPT_CAPABILITY } from './tertiary-transcript.service';
import { UniversityRegistrationGrantGate } from './university-registration-grant.helper';

const refusal = () =>
  new ForbiddenException({
    code: 'TERTIARY.TRANSCRIPT.CAPABILITY_REQUIRED',
    message: 'The transcript grant is not held at this school',
  });

/** INV-CONC-002: a stored copy answers only its issuer, who still holds the grant. */
export const transcriptCopyReplayView: ReplayView = async (
  prisma,
  tenantId,
  cached,
  request,
) => {
  const user = (request as unknown as RoleScopedRequest).user;
  const body = cached as { id?: string; data?: { id?: string } };
  const id = body.data?.id ?? body.id;
  if (!tenantId || !user?.sub || !id) throw refusal();
  const copy = await prisma.tertiary_transcript_copies.findFirst({
    where: { id, tenant_id: tenantId, issued_by: user.sub },
    select: { organization_id: true },
  });
  if (!copy) throw refusal();
  await new UniversityRegistrationGrantGate().require(
    prisma,
    {
      tenantId,
      userId: user.sub,
      sessionId: user.sessionId ?? undefined,
      impersonated: Boolean(user.actorSub || user.impersonationSessionId),
    },
    copy.organization_id,
    TRANSCRIPT_CAPABILITY,
  );
  return cached;
};
