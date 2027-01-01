import type { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { DecisionRow } from './recruitment-decision-model.helper';
import { assertRecruitmentGrantNow } from './recruitment-live-grant.helper';
import type { RequisitionActor } from './recruitment-requisition-model.helper';

/**
 * The decision this intent already wrote, or null. The answer goes only to its
 * own reviewer, and only while the live grant and second factor still pass.
 */
export async function storedDecision(
  tx: Prisma.TransactionClient,
  actor: RequisitionActor,
  applicationId: string,
  intentId: string,
  digest: string,
): Promise<DecisionRow | null> {
  const prior = await tx.recruitment_decisions.findFirst({
    where: { tenant_id: actor.tenantId, intent_id: intentId },
  });
  if (!prior) return null;
  if (
    prior.digest !== digest ||
    prior.application_id !== applicationId ||
    prior.reviewer_user_id !== actor.userId
  ) {
    throw new DomainException(
      ErrorCode.RECRUITMENT_INTENT_CONFLICT,
      'This intent was already used for a different decision',
    );
  }
  await assertRecruitmentGrantNow(
    tx,
    actor,
    prior.organization_id,
    'recruitment.decision.record',
  );
  return prior;
}
