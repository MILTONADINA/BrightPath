import { ConflictException } from '@nestjs/common';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { assertIndependentReviewer } from './employment-appeal.rules';
import { auditAppealEvent, loadScopedAppeal, type Tx } from './employment-appeal.helper';
import { requireAppealReviewerWhenCaseLinked } from './employment-case-effect.helper';
import {
  appendAppealEvent,
  findAppealEventByIntent,
} from './employment-appeal-history.helper';
import { ResolveEmploymentAppealDto } from './dto/employment-appeal.dto';

/** EmploymentAppealService.resolve, run inside its serializable transaction. */
export async function resolveAppealInTransaction(
  tx: Tx,
  appealId: string,
  tenantId: string,
  scope: ActorOrganizationScope,
  dto: ResolveEmploymentAppealDto,
  actorUserId: string,
) {
  const appeal = await loadScopedAppeal(tx, appealId, tenantId, scope);
  await requireAppealReviewerWhenCaseLinked(
    tx, tenantId, appeal.organization_id, appeal.staff_id, actorUserId,
  );
  assertIndependentReviewer(
    actorUserId,
    appeal.decided_by,
    appeal.opened_by,
  );
  const replayed = await findAppealEventByIntent(
    tx,
    tenantId,
    dto.intent_id,
  );
  if (replayed) {
    if (
      replayed.appeal_id === appeal.id &&
      replayed.event_kind === 'resolved'
    ) {
      return appeal;
    }
    throw new ConflictException(
      'This intent id was already used for a different appeal event',
    );
  }
  if (appeal.outcome) {
    throw new ConflictException('This appeal was already resolved');
  }
  const updated = await tx.employment_appeals.updateMany({
    where: { id: appeal.id, tenant_id: tenantId, outcome: null },
    data: {
      outcome: dto.outcome,
      reviewer_user_id: actorUserId,
      resolved_at: new Date(),
    },
  });
  if (updated.count !== 1) {
    throw new ConflictException('This appeal was resolved concurrently');
  }
  await appendAppealEvent(tx, {
    tenantId,
    appeal,
    kind: 'resolved',
    intentId: dto.intent_id,
    actorUserId,
    snapshot: { outcome: dto.outcome },
  });
  await auditAppealEvent(tx, tenantId, actorUserId, appeal, 'resolved', {
    outcome: dto.outcome,
  });
  return {
    ...appeal,
    outcome: dto.outcome,
    reviewer_user_id: actorUserId,
  };
}
