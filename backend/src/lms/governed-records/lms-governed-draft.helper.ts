import type { Prisma } from '@prisma/client';
import type { GovernedActor } from './lms-governed-authority';
import { headRecord } from './lms-governed-in-force.helper';
import {
  GOVERNED,
  type GovernedFamily,
  type GovernedRow,
} from './lms-governed-records.contract';
import { deny, missing, refuse } from './lms-governed-refusal';

export const chainHead = (
  tx: Prisma.TransactionClient,
  actor: GovernedActor,
  family: GovernedFamily,
  chainId: string,
) =>
  headRecord(
    tx,
    actor.tenantId,
    actor.schoolId,
    GOVERNED[family].stored,
    chainId,
  );

/** The newest draft of its version in this school, written by someone else. */
export async function pendingDraft(
  tx: Prisma.TransactionClient,
  actor: GovernedActor,
  family: GovernedFamily,
  draftId: string,
): Promise<GovernedRow> {
  const where = {
    tenant_id: actor.tenantId,
    organization_id: actor.schoolId,
    family: GOVERNED[family].stored,
    stage: 'draft',
  };
  const draft: GovernedRow | null = await tx.lms_governed_records.findFirst({
    where: { ...where, id: draftId },
    include: { items: true },
  });
  if (!draft) missing();
  if (draft.drafter_id === actor.personId)
    deny('LMS.GOVERNED.SELF_APPROVAL_DENIED');
  const newest = await tx.lms_governed_records.findFirst({
    where: {
      ...where,
      chain_id: draft.chain_id,
      version_no: draft.version_no,
    },
    orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
    select: { id: true },
  });
  if (newest?.id !== draft.id) refuse('LMS.GOVERNED.DRAFT_SUPERSEDED');
  return draft;
}
