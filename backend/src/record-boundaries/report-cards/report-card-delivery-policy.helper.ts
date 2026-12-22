import type { Prisma } from '@prisma/client';
import {
  assertSameRecordIntent,
  recordDigest,
  writeRecordAudit,
} from '../record-boundary-common.helper';
import {
  deliveryRefusal,
  deliveryScope,
  validateDeliveryPolicy,
  type DeliveryActor,
  type DeliveryPolicyInput,
} from './report-card-delivery-governance.helper';

/** Like organization-institution-policy-publish.helper.ts:95: append, never rewrite. */
export async function publishDeliveryPolicy(
  tx: Prisma.TransactionClient,
  actor: DeliveryActor,
  input: DeliveryPolicyInput,
  now: Date,
) {
  const scope = deliveryScope(actor);
  const digest = recordDigest({
    ...input,
    effectiveFrom: input.effectiveFrom.toISOString(),
    effectiveTo: input.effectiveTo?.toISOString() ?? null,
  });
  const prior = await tx.report_card_delivery_policy_versions.findFirst({
    where: { ...scope, intent_id: input.intentId },
  });
  if (prior) {
    assertSameRecordIntent(prior.intent_digest, digest);
    if (prior.published_by !== actor.personId)
      deliveryRefusal(
        'REPORT_CARD.DELIVERY.INTENT_CONFLICT',
        'This intent belongs to another decision.',
        409,
      );
    return prior;
  }
  validateDeliveryPolicy(input, now);
  const latest = await tx.report_card_delivery_policy_versions.findFirst({
    where: scope,
    orderBy: { version_no: 'desc' },
  });
  if (
    (latest?.version_no ?? 0) !== input.baseVersion ||
    (latest && input.effectiveFrom <= latest.effective_from)
  ) {
    deliveryRefusal(
      'REPORT_CARD.DELIVERY.POLICY_CHANGED',
      'Reload the current policy version before publishing.',
    );
  }
  const row = await tx.report_card_delivery_policy_versions.create({
    data: {
      ...scope,
      version_no: input.baseVersion + 1,
      intent_id: input.intentId,
      intent_digest: digest,
      channels: input.channels,
      recipient_relationships: input.recipientRelationships,
      effective_from: input.effectiveFrom,
      effective_to: input.effectiveTo,
      prepared_by: input.subjectId,
      published_by: actor.personId,
      reason: input.reason,
      evidence: input.evidence,
      provenance: input.provenance,
    },
  });
  await writeRecordAudit(tx, {
    tenantId: actor.tenantId,
    organizationId: actor.organizationId,
    actorId: actor.personId,
    action: 'REPORT_CARD_DELIVERY_POLICY_PUBLISH',
    resourceType: 'ReportCardDeliveryPolicy',
    resourceId: row.id,
    changes: {
      version_no: row.version_no,
      reason: input.reason,
      evidence: input.evidence,
      provenance: input.provenance,
      effective_from: input.effectiveFrom.toISOString(),
      effective_to: input.effectiveTo?.toISOString() ?? null,
    },
  });
  return row;
}

/** The next version closes the previous window without editing it. Expiry never revives an older version. */
export async function effectiveDeliveryPolicy(
  tx: Prisma.TransactionClient,
  actor: DeliveryActor,
  now: Date,
) {
  const row = await tx.report_card_delivery_policy_versions.findFirst({
    where: { ...deliveryScope(actor), effective_from: { lte: now } },
    orderBy: { effective_from: 'desc' },
  });
  if (!row || (row.effective_to && row.effective_to <= now)) {
    deliveryRefusal(
      'REPORT_CARD.DELIVERY.POLICY_NOT_AVAILABLE',
      'Not available until the institution publishes an effective delivery policy.',
    );
  }
  return row;
}
