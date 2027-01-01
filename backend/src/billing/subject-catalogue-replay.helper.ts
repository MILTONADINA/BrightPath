import { ForbiddenException, type ExecutionContext } from '@nestjs/common';
import { loadSessionElevation } from '../auth/mfa-session-proof.helper';
import { requireSchoolCapability } from '../auth/role-grants/school-capability-holding.helper';
import { StepUpRefusal } from '../common/errors/step-up-refusal.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { ReplayView } from '../common/interceptors/idempotency.interceptor';

type Req = Parameters<typeof requireSchoolCapability>[0] & {
  user?: { sub?: string; sessionId?: string | null };
  body?: { organization_id?: string };
};

async function proven(
  prisma: Parameters<ReplayView>[0],
  context: ExecutionContext | undefined,
) {
  if (!context) throw new ForbiddenException();
  const req = context.switchToHttp().getRequest<Req>();
  const proof = await loadSessionElevation(
    prisma,
    req.user?.sub ?? '',
    req.user?.sessionId ?? null,
  );
  if (!proof)
    throw new StepUpRefusal(
      ErrorCode.SECURITY_STEP_UP_REQUIRED,
      'A second factor is required.',
    );
  return req;
}

/** A stored draft answer is given only on today's grant and second factor. */
export const draftReplayView: ReplayView = async (
  prisma,
  _tenant,
  cached,
  context,
) => {
  const req = await proven(prisma, context);
  await requireSchoolCapability(
    req,
    req.body?.organization_id ?? '',
    'academic.subject.write',
    prisma,
    true,
  );
  return cached;
};

/** The nomination is read by the publish guard, which ran before this. */
export const publishReplayView: ReplayView = async (
  prisma,
  _tenant,
  cached,
  context,
) => {
  await proven(prisma, context);
  return cached;
};
