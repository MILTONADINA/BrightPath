/**
 * Feature 77 FR-038: what a research approval or data grant write reads again
 * inside its own transaction, after the school's approver lock, and what a
 * stored answer passes before it is released again. The request's snapshot is
 * not proof after a wait.
 */
import { ForbiddenException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { lockApproverSchool } from '../approver-grants/approver-grants-clock.helper';
import type { ApproverFamily } from '../approver-grants/approver-families';
import { NamedApproverService } from '../approver-grants/named-approver.service';
import { loadSessionAssurance } from '../auth/mfa-session-proof.helper';
import { sessionFactorProven } from '../auth/role-grants/session-second-factor';
import { ErrorCode } from '../common/errors/error-codes';
import { StepUpRefusal } from '../common/errors/step-up-refusal.exception';
import type { ReplayView } from '../common/interceptors/idempotency.interceptor';
import type { ResearchActor } from './research-actor-context.helper';

type Tx = Prisma.TransactionClient;

/** The school's approver lock, then this session's second factor. */
export async function lockAndProveFactor(
  tx: Tx,
  actor: ResearchActor,
  organizationId: string,
): Promise<void> {
  await lockApproverSchool(tx, actor.tenantId, organizationId);
  const { elevation } = await loadSessionAssurance(
    tx,
    actor.userId,
    actor.sessionId ?? null,
  );
  if (!elevation)
    throw new StepUpRefusal(
      ErrorCode.SECURITY_STEP_UP_REQUIRED,
      'Verify your second factor for this research duty.',
    );
}

/**
 * A stored answer goes only to a person still named for the family at the
 * answer's school, with this session's second factor.
 */
export function researchReplayView(family: ApproverFamily): ReplayView {
  return async (prisma, tenantId, cached) => {
    const answer = cached as {
      organization_id?: string;
      acted_by?: string;
      revoked_by?: string | null;
      granted_by?: string;
    } | null;
    const actor =
      answer?.acted_by ?? answer?.revoked_by ?? answer?.granted_by ?? null;
    const held =
      !!tenantId &&
      !!actor &&
      !!answer?.organization_id &&
      (await new NamedApproverService(prisma, {
        user: { tenant_id: tenantId },
      }).isNamedApprover(answer.organization_id, family, actor));
    if (!held)
      throw new ForbiddenException({
        code: ErrorCode.RESEARCH_AUTHORITY_MISSING,
        message: 'The research capability for this action is not granted',
      });
    if (!sessionFactorProven(actor))
      throw new StepUpRefusal(
        ErrorCode.SECURITY_STEP_UP_REQUIRED,
        'Verify your second factor for this research duty.',
      );
    return cached;
  };
}
