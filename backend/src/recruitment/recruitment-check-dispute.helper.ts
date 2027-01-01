import type { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { reloadCheck } from './recruitment-check-intent.helper';
import type { CheckRow } from './recruitment-check-model.helper';
import { RECRUITMENT_REFUSAL } from './recruitment-policy.helper';
import { recruitmentRefusal } from './recruitment-refusal.helper';
import type { RequisitionActor } from './recruitment-requisition-model.helper';

/**
 * Moves a check's dispute state by compare-and-set on the state the caller read:
 * a changed state refuses, so a race leaves one outcome. The check must belong
 * to the application named in the path, in the actor's tenant and school.
 */
export async function moveCheckDispute(
  tx: Prisma.TransactionClient,
  actor: RequisitionActor,
  applicationId: string,
  checkId: string,
  from: string[],
  to: string,
  authorize: (organizationId: string) => Promise<void>,
): Promise<CheckRow> {
  await authorize((await reloadCheck(tx, actor, checkId)).organization_id);
  const current = await reloadCheck(tx, actor, checkId);
  if (current.application_id !== applicationId) {
    throw new DomainException(ErrorCode.RESOURCE_NOT_FOUND, 'Check not found');
  }
  const moved = await tx.recruitment_checks.updateMany({
    where: {
      id: checkId,
      tenant_id: actor.tenantId,
      organization_id: current.organization_id,
      dispute_state: { in: from },
    },
    data: { dispute_state: to, dispute_changed_at: new Date() },
  });
  if (moved.count !== 1) {
    throw recruitmentRefusal({
      ok: false,
      reason: RECRUITMENT_REFUSAL.CHECK_STATE_CONFLICT,
    });
  }
  return reloadCheck(tx, actor, checkId);
}
