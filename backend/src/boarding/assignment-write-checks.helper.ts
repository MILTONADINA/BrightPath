import { HttpException, NotFoundException } from '@nestjs/common';
import type { Request } from 'express';
import { loadSessionElevation } from '../auth/mfa-session-proof.helper';
import {
  ApproverNomination,
  namedApproverRefused,
} from '../approver-grants/approver-nomination.helper';
import type { ApproverFamily } from '../approver-grants/approver-families';
import { NamedApproverService } from '../approver-grants/named-approver.service';
import { ErrorCode } from '../common/errors/error-codes';
import { StepUpRefusal } from '../common/errors/step-up-refusal.exception';
import type { ReplayView } from '../common/interceptors/idempotency.interceptor';

/**
 * A decision names who may read or record for learners, so it takes this
 * session's own second factor, read from the store by the transaction that
 * writes: a proof that ran out while the school lock was awaited refuses.
 */
export async function requireAssignmentSecondFactor(
  db: Parameters<typeof loadSessionElevation>[0],
  actorId: string,
  sessionId: string | null | undefined,
): Promise<void> {
  if (await loadSessionElevation(db, actorId, sessionId ?? null)) return;
  throw new StepUpRefusal(
    ErrorCode.SECURITY_STEP_UP_REQUIRED,
    'Verify your second factor before continuing.',
  );
}

/**
 * A refusal the caller is answered comes before the commit: a throw inside the
 * writing transaction rolls it back. So it frees the Idempotency-Key. A 5xx or
 * a driver error proves nothing and is left as it is.
 */
export function provenBeforeEffect(error: unknown): never {
  if (error instanceof HttpException && error.getStatus() < 500)
    Object.assign(error, { provenNoEffect: true });
  throw error;
}

type SessionRequest = Request & {
  user?: { sub?: string; tenant_id?: string; sessionId?: string | null };
};

/**
 * A stored receipt is answered only to a person the school still names for the
 * family, with a live second factor: the same reads the decision makes.
 */
export const assignmentReplayView =
  (family: ApproverFamily): ReplayView =>
  async (prisma, tenantId, cached, request) => {
    const { user, params } = request as SessionRequest;
    const schoolId = params?.schoolId;
    if (!tenantId || !user?.sub || typeof schoolId !== 'string') {
      throw new NotFoundException('Assignment target not found');
    }
    const scoped = request as SessionRequest;
    const { code, grant } = await new ApproverNomination(
      new NamedApproverService(prisma, scoped),
      scoped,
    ).schoolNamedApprover(prisma, {
      tenantId,
      organizationId: schoolId,
      family,
      personId: user.sub,
    });
    if (!grant) namedApproverRefused(code, family);
    await requireAssignmentSecondFactor(prisma, user.sub, user.sessionId);
    return cached;
  };
