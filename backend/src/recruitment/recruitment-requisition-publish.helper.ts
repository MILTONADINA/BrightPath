import type { Prisma } from '@prisma/client';
import type { AuditService } from '../audit/audit.service';
import { auditRecruitmentRow } from './recruitment-intent.helper';
import {
  assertRecruitmentGrantNow,
  refuseOwnRequisition,
} from './recruitment-live-grant.helper';
import type { RequisitionActor } from './recruitment-requisition-model.helper';
import {
  approvedPolicyVersion,
  markPublished,
  reloadScoped,
  requirePublishable,
} from './recruitment-requisition-write.helper';

/** The live grant of the publisher, read inside the transaction. */
export const publisherNow = (
  tx: Prisma.TransactionClient,
  actor: RequisitionActor,
  row: { organization_id: string },
) =>
  assertRecruitmentGrantNow(
    tx,
    actor,
    row.organization_id,
    'recruitment.requisition.publish',
  );

/**
 * Publication of exactly the reviewed draft by a second person: the row and its
 * audit are written in the caller's transaction.
 */
export async function publishReviewed(
  audit: AuditService,
  tx: Prisma.TransactionClient,
  actor: RequisitionActor,
  id: string,
  reviewed_revision: number,
) {
  const current = await reloadScoped(tx, actor, id);
  await publisherNow(tx, actor, current);
  await refuseOwnRequisition(tx, actor, id);
  const policy = await approvedPolicyVersion(
    tx,
    actor.tenantId,
    current.organization_id,
  );
  const approved = requirePublishable(
    actor,
    current,
    reviewed_revision,
    policy,
  );
  const published = await markPublished(
    tx,
    actor,
    current,
    reviewed_revision,
    approved,
  );
  await auditRecruitmentRow(audit, tx, actor, 'UPDATE', published);
  return published;
}
