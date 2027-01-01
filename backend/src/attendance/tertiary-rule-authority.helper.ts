import { ForbiddenException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import {
  NamedApproverService,
  type NamedApproverRequest,
} from '../approver-grants/named-approver.service';
import { loadSessionElevation } from '../auth/mfa-session-proof.helper';
import { ErrorCode } from '../common/errors/error-codes';
import { StepUpRefusal } from '../common/errors/step-up-refusal.exception';
import type { PrismaService } from '../prisma/prisma.service';

/**
 * PROVISIONAL (J148, J149): the school-named attendance rule approvers draft,
 * publish and read. Nobody else does: no role label and no other grant.
 */
export const RULE_APPROVER_FAMILY = 'tertiary_attendance_rule';

export interface RuleActor {
  tenantId: string;
  userId: string;
  organizationId: string;
  sessionId: string | null;
  /** The verified request: the nomination check refuses support sessions. */
  request: NamedApproverRequest;
}

export function secondFactorRequired(): never {
  throw new StepUpRefusal(
    ErrorCode.SECURITY_STEP_UP_REQUIRED,
    'A second factor is required. Nothing was written.',
  );
}

/**
 * Inside the writing transaction: takes the school grant lock, then reads the
 * live nomination and the session's second factor again. The request's earlier
 * answer is not proof; either may have ended while the lock was awaited.
 */
export async function requireRuleAuthority(
  prisma: PrismaService,
  tx: Prisma.TransactionClient,
  actor: RuleActor,
): Promise<void> {
  await new NamedApproverService(prisma, actor.request).requireNamedApprover(
    actor.organizationId,
    RULE_APPROVER_FAMILY,
    actor.userId,
    tx,
  );
  if (!(await loadSessionElevation(tx, actor.userId, actor.sessionId)))
    secondFactorRequired();
}

export function actorOfRuleRequest(request: {
  tertiaryRuleActor?: RuleActor;
}): RuleActor {
  if (!request.tertiaryRuleActor)
    throw new ForbiddenException('One acting school is required');
  return request.tertiaryRuleActor;
}
