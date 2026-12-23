import type { Prisma } from '@prisma/client';
import {
  assertSameRecordIntent,
  recordDigest,
  recordNotFound,
  writeRecordAudit,
} from '../record-boundary-common.helper';
import {
  deliveryRefusal,
  deliveryScope,
  validateDeliveryPolicy,
  type DeliveryActor,
  type DeliveryPolicyInput,
} from './report-card-delivery-governance.helper';

/** What a preparer saves; who prepared it is the signed-in person, never input. */
export type DeliveryDraftInput = Omit<
  DeliveryPolicyInput,
  'subjectId' | 'baseVersion'
>;

export type DeliveryPublicationInput = Pick<
  DeliveryPolicyInput,
  'intentId' | 'baseVersion' | 'reason' | 'evidence' | 'provenance'
> & { draftId: string };

/** FR-045: one append-only draft per intent, with its audit fact. */
export async function saveDeliveryDraft(
  tx: Prisma.TransactionClient,
  actor: DeliveryActor,
  input: DeliveryDraftInput,
  now: Date,
) {
  const scope = deliveryScope(actor);
  const digest = recordDigest({
    ...input,
    effectiveFrom: input.effectiveFrom.toISOString(),
    effectiveTo: input.effectiveTo?.toISOString() ?? null,
  });
  const prior = await tx.report_card_delivery_policy_drafts.findFirst({
    where: { ...scope, intent_id: input.intentId },
  });
  if (prior) {
    assertSameRecordIntent(prior.intent_digest, digest);
    if (prior.prepared_by !== actor.personId)
      deliveryRefusal(
        'REPORT_CARD.DELIVERY.INTENT_CONFLICT',
        'This intent belongs to another decision.',
      );
    return prior;
  }
  validateDeliveryPolicy({ ...input, baseVersion: 0, subjectId: '' }, now);
  const row = await tx.report_card_delivery_policy_drafts.create({
    data: {
      ...scope,
      intent_id: input.intentId,
      intent_digest: digest,
      channels: input.channels,
      recipient_relationships: input.recipientRelationships,
      effective_from: input.effectiveFrom,
      effective_to: input.effectiveTo,
      prepared_by: actor.personId,
      // The list is keyset-ordered by this column, so it carries the
      // millisecond precision a cursor row is read back with.
      prepared_at: now,
      reason: input.reason,
      evidence: input.evidence,
      provenance: input.provenance,
    },
  });
  await writeRecordAudit(tx, {
    tenantId: actor.tenantId,
    organizationId: actor.organizationId,
    actorId: actor.personId,
    action: 'REPORT_CARD_DELIVERY_POLICY_DRAFT',
    resourceType: 'ReportCardDeliveryPolicyDraft',
    resourceId: row.id,
    changes: {
      reason: input.reason,
      evidence: input.evidence,
      provenance: input.provenance,
    },
  });
  return row;
}

/** The publication request with content and preparer taken from the draft. */
export async function publicationFromDraft(
  db: Pick<Prisma.TransactionClient, 'report_card_delivery_policy_drafts'>,
  actor: DeliveryActor,
  input: DeliveryPublicationInput,
): Promise<DeliveryPolicyInput> {
  const draft = await db.report_card_delivery_policy_drafts.findFirst({
    where: { ...deliveryScope(actor), id: input.draftId },
  });
  if (!draft) throw recordNotFound();
  return {
    intentId: input.intentId,
    baseVersion: input.baseVersion,
    reason: input.reason,
    evidence: input.evidence,
    provenance: input.provenance,
    subjectId: draft.prepared_by,
    channels: draft.channels,
    recipientRelationships: draft.recipient_relationships,
    effectiveFrom: draft.effective_from,
    effectiveTo: draft.effective_to,
  };
}
