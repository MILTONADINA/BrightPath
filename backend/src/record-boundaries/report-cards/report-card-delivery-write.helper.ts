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
  type DeliveryActor,
  type DeliveryObservationInput,
} from './report-card-delivery-governance.helper';
import { effectiveDeliveryPolicy } from './report-card-delivery-policy.helper';

const ACTION = 'REPORT_CARD_DELIVERY_OBSERVATION';
const RESOURCE = 'ReportCardDelivery';

function observationAudit(
  tx: Prisma.TransactionClient,
  actor: DeliveryActor,
  id: string,
) {
  return tx.audit_logs.findFirst({
    where: {
      tenant_id: actor.tenantId,
      school_id: actor.organizationId,
      resource_id: id,
      resource_type: RESOURCE,
      action: ACTION,
    },
    select: { user_id: true, changes: true },
  });
}

function auditString(changes: Prisma.JsonValue, field: string): string | null {
  if (changes === null || Array.isArray(changes) || typeof changes !== 'object')
    return null;
  const value = changes[field];
  return typeof value === 'string' ? value : null;
}

/** One observation plus its attributable evidence, not a send or a fabricated delivery receipt. */
export async function writeDeliveryObservation(
  tx: Prisma.TransactionClient,
  actor: DeliveryActor,
  input: DeliveryObservationInput,
  now: Date,
) {
  const scope = deliveryScope(actor);
  const issue = await tx.report_card_issues.findFirst({
    where: { ...scope, id: input.issueId },
    select: {
      id: true,
      student_id: true,
      issued_by: true,
      publication_state: true,
    },
  });
  if (!issue) throw recordNotFound();
  const link = await tx.student_guardians.findFirst({
    where: {
      tenant_id: actor.tenantId,
      student_id: issue.student_id,
      guardian_id: input.recipientGuardianId,
      guardians: { is: { tenant_id: actor.tenantId, user_id: { not: null } } },
    },
    select: { relationship: true, guardians: { select: { user_id: true } } },
  });
  if (!link) throw recordNotFound();
  if (
    actor.personId === issue.issued_by ||
    actor.personId === link.guardians.user_id
  ) {
    deliveryRefusal(
      'REPORT_CARD.DELIVERY.SELF_APPROVAL',
      'The issuer and recipient cannot approve this delivery observation.',
      403,
    );
  }
  const digest = recordDigest(input);
  const prior = await tx.report_card_issue_deliveries.findFirst({
    where: { ...scope, id: input.intentId },
  });
  if (prior) {
    const audit = await observationAudit(tx, actor, prior.id);
    assertSameRecordIntent(
      audit ? auditString(audit.changes, 'request_digest') : null,
      digest,
    );
    if (audit?.user_id !== actor.personId)
      deliveryRefusal(
        'REPORT_CARD.DELIVERY.INTENT_CONFLICT',
        'This intent belongs to another decision.',
      );
    if (
      auditString(audit.changes, 'recipient_relationship') !== link.relationship
    )
      throw recordNotFound();
    return prior;
  }
  if (
    issue.publication_state !== 'PUBLISHED' ||
    (await tx.report_card_issues.findFirst({
      where: { ...scope, supersedes_id: issue.id },
      select: { id: true },
    }))
  )
    deliveryRefusal(
      'REPORT_CARD.DELIVERY.ISSUE_NOT_CURRENT',
      'Only the current published issue accepts new observations.',
    );
  const policy = await effectiveDeliveryPolicy(tx, actor, now);
  if (!policy.recipient_relationships.includes(link.relationship))
    throw recordNotFound();
  if (!policy.channels.includes(input.channel)) {
    deliveryRefusal(
      'REPORT_CARD.DELIVERY.CHANNEL_NOT_APPROVED',
      'This channel is not in the institution policy.',
      422,
    );
  }
  if (input.supersedesId) {
    const previous = await tx.report_card_issue_deliveries.findFirst({
      where: {
        ...scope,
        id: input.supersedesId,
        issue_id: issue.id,
        channel: input.channel,
      },
      select: { id: true },
    });
    const evidence = previous
      ? await observationAudit(tx, actor, previous.id)
      : null;
    if (
      !evidence ||
      auditString(evidence.changes, 'recipient_guardian_id') !==
        input.recipientGuardianId
    )
      throw recordNotFound();
    const successor = await tx.audit_logs.findFirst({
      where: {
        tenant_id: actor.tenantId,
        school_id: actor.organizationId,
        resource_type: RESOURCE,
        action: ACTION,
        changes: { path: ['supersedes_id'], equals: input.supersedesId },
      },
      select: { id: true },
    });
    if (successor)
      deliveryRefusal(
        'REPORT_CARD.DELIVERY.OBSERVATION_SUPERSEDED',
        'Correct the latest observation instead.',
      );
  }
  const row = await tx.report_card_issue_deliveries.create({
    data: {
      ...scope,
      id: input.intentId,
      issue_id: issue.id,
      channel: input.channel,
      state: input.state,
      failure_code: input.failureCode,
      recorded_at: now,
    },
  });
  await writeRecordAudit(tx, {
    tenantId: actor.tenantId,
    organizationId: actor.organizationId,
    actorId: actor.personId,
    action: ACTION,
    resourceType: RESOURCE,
    resourceId: row.id,
    changes: {
      request_digest: digest,
      policy_version_id: policy.id,
      subject_id: input.subjectId,
      recipient_guardian_id: input.recipientGuardianId,
      recipient_relationship: link.relationship,
      reason: input.reason,
      evidence: input.evidence,
      provenance: input.provenance,
      effective_from: policy.effective_from.toISOString(),
      effective_to: policy.effective_to?.toISOString() ?? null,
      supersedes_id: input.supersedesId,
      observation: input.state === 'PENDING' ? 'UNKNOWN' : 'RECORDED_FAILURE',
    },
  });
  return row;
}
