import type { Prisma } from '@prisma/client';
import {
  GOVERNED,
  type GovernedFamily,
  type GovernedSubject,
} from './lms-governed-records.contract';
import { refuse } from './lms-governed-refusal';

/**
 * Writes the record the existing readers use and returns its id. It runs before
 * every other write of the publication, so its refusal proves no effect.
 */
export async function project(
  tx: Prisma.TransactionClient,
  family: GovernedFamily,
  actor: { tenantId: string; schoolId: string; personId: string },
  action: string,
  subject: GovernedSubject,
  context: { draftId: string; headRef: string | null; now: Date },
): Promise<string | null> {
  const scope = {
    tenant_id: actor.tenantId,
    organization_id: actor.schoolId,
  };
  const operation_id = GOVERNED[family].operation;
  if (family === 'discussion-holds') {
    if (action === 'place') {
      const hold = await tx.lms_discussion_holds.create({
        data: {
          ...scope,
          operation_id,
          contribution_id: subject.contributionId as string,
          hold_ref: `governed-${context.draftId}`,
          created_by: actor.personId,
          released_at: null,
        },
      });
      return hold.id;
    }
    // Only the hold this chain placed; a hold from elsewhere keeps standing.
    const released = await tx.lms_discussion_holds.updateMany({
      where: { ...scope, id: context.headRef ?? '', released_at: null },
      data: { released_at: context.now, operation_id },
    });
    if (released.count !== 1) refuse('LMS.GOVERNED.NOTHING_IN_FORCE');
    return context.headRef;
  }
  if (action === 'withdraw') return null;
  if (family === 'discussion-retention') {
    const plan = await tx.lms_discussion_retention_plans.create({
      data: {
        ...scope,
        operation_id,
        purpose: 'discussion_content',
        status: 'approved',
        policy_ref: subject.policyRef,
        approved_by: actor.personId,
        approved_at: context.now,
      },
    });
    await tx.lms_discussion_retention_plan_items.createMany({
      data: (subject.items ?? []).map((item) => ({
        ...scope,
        operation_id,
        plan_id: plan.id,
        item_kind: item.kind,
        contribution_id: item.contributionId,
      })),
    });
    return plan.id;
  }
  const key = {
    ...scope,
    profile_id: subject.profileId as string,
    proof_kind: subject.proofKind as string,
  };
  // Unique per kind and append-only: the record in force carries later receipts.
  const existing = await tx.lms_offline_quiz_proofs.findFirst({ where: key });
  if (existing) return existing.id;
  const proof = await tx.lms_offline_quiz_proofs.create({
    data: { ...key, operation_id, receipt_ref: subject.receiptRef as string },
  });
  return proof.id;
}
