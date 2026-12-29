import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  auditProducer,
  lockProducer,
  producerConflict,
  producerDigest,
  producerRefusal,
  refusingProducerApprovers,
  requireProducerApprover,
  type NamedProducerApprovers,
  type ProducerContext,
  type ProducerStore,
  type ProducerTx,
} from './tvet-producer-governance.helper';

export interface InvalidationReview {
  intentId: string;
  invalidationId: string;
  reason: string;
  evidenceRef: string;
  /** Receipt for a separate governed award action, NOT authority to change an award. */
  followUpRef: string;
}
export interface InvalidationSource {
  id: string;
  outcome_id: string;
  reason: string;
  invalidated_by: string;
  rule_version_id: string;
  student_id: string;
  author_id: string;
  subject_id: string | null;
  review_recorded: boolean;
}
async function invalidationSource(
  tx: ProducerTx,
  ctx: ProducerContext,
  id: string,
) {
  const rows = await tx.$queryRaw<InvalidationSource[]>(Prisma.sql`
    SELECT i.id,i.outcome_id,i.reason,i.invalidated_by,o.rule_version_id,o.student_id,
      s.user_id AS author_id,l.profile_id AS subject_id,
      EXISTS(SELECT 1 FROM public.competency_invalidation_reviews v WHERE v.tenant_id=i.tenant_id
        AND v.organization_id=i.organization_id AND v.invalidation_id=i.id) AS review_recorded
    FROM public.competency_outcome_invalidations i
    JOIN public.competency_component_outcomes o ON o.id=i.outcome_id
      AND o.tenant_id=i.tenant_id AND o.organization_id=i.organization_id
    JOIN public.staff s ON s.id=o.assessor_staff_id AND s.tenant_id=o.tenant_id AND s.organization_id=o.organization_id
    JOIN public.students l ON l.id=o.student_id AND l.tenant_id=o.tenant_id AND l.organization_id=o.organization_id
    WHERE i.tenant_id=${ctx.tenantId}::uuid AND i.organization_id=${ctx.organizationId}::uuid
      AND i.id=${id}::uuid`);
  if (!rows[0]) throw new NotFoundException('Not found');
  return rows[0];
}
/** J162: reviewer read others can bind to, retaining original rule + outcome.
 * Award records remain independent immutable human decisions, never rewritten.
 */
export async function readInvalidationReview<Tx extends ProducerTx>(
  store: ProducerStore<Tx>,
  ctx: ProducerContext,
  invalidationId: string,
  approvers: NamedProducerApprovers<Tx> = refusingProducerApprovers,
  beforeId?: string,
) {
  await requireProducerApprover(
    ctx,
    'competency_outcome_invalidations',
    '',
    approvers,
  );
  return store.$transaction(async (tx) => {
    const invalidation = await invalidationSource(tx, ctx, invalidationId);
    const reviews = await tx.$queryRaw<
      Array<{ id: string; user_id: string; changes: Prisma.JsonValue }>
    >(Prisma.sql`
      SELECT a.id,a.user_id,a.changes FROM public.competency_invalidation_reviews v
      JOIN public.audit_logs a ON a.tenant_id=v.tenant_id AND a.school_id=v.organization_id
        AND a.resource_type='competency_invalidation_review' AND a.resource_id=v.id
      WHERE v.tenant_id=${ctx.tenantId}::uuid AND v.organization_id=${ctx.organizationId}::uuid
        AND v.invalidation_id=${invalidationId}::uuid
        AND (${beforeId ?? null}::uuid IS NULL OR a.id<${beforeId ?? null}::uuid)
      ORDER BY a.id DESC LIMIT 101`);
    return {
      invalidation,
      reviews: reviews.slice(0, 100),
      next_cursor: reviews.length > 100 ? reviews[99].id : null,
      review_state: invalidation.review_recorded ? 'RECORDED' : 'REQUIRED',
    };
  });
}
/** Retained downstream review receipt: provenance and follow-up, not automatic
 * re-evaluation or an award correction. Reuses tvet-logbook-correct.helper.ts:47-76.
 */
export async function recordInvalidationReview<Tx extends ProducerTx>(
  store: ProducerStore<Tx>,
  ctx: ProducerContext,
  input: InvalidationReview,
  approvers: NamedProducerApprovers<Tx> = refusingProducerApprovers,
) {
  if (
    !input.reason.trim() ||
    !input.evidenceRef.trim() ||
    !input.followUpRef.trim()
  )
    producerRefusal('COMPETENCY.INVALIDATION.REVIEW_EVIDENCE_REQUIRED');
  const digest = producerDigest(ctx, input);
  return store.$transaction(async (tx) => {
    await lockProducer(tx, ctx, 'competency_invalidation_review');
    const source = await invalidationSource(tx, ctx, input.invalidationId);
    await requireProducerApprover(
      ctx,
      'competency_outcome_invalidations',
      source.author_id,
      approvers,
      tx,
    );
    if (source.subject_id === ctx.actorId)
      producerRefusal('COMPETENCY.INVALIDATION.SOURCE_REQUIRED');
    const prior = await tx.$queryRaw<
      Array<{ request_digest: string }>
    >(Prisma.sql`
      SELECT request_digest FROM public.competency_invalidation_reviews
      WHERE tenant_id=${ctx.tenantId}::uuid AND organization_id=${ctx.organizationId}::uuid
        AND id=${input.intentId}::uuid`);
    if (prior.length) {
      if (prior.length !== 1 || prior[0].request_digest !== digest)
        producerConflict();
      return { id: input.intentId, invalidation_id: source.id };
    }
    await auditProducer(
      tx,
      ctx,
      'competency_invalidation_review',
      input.intentId,
      {
        invalidation_id: source.id,
        outcome_id: source.outcome_id,
        rule_version_id: source.rule_version_id,
        reason: input.reason,
        evidence_ref: input.evidenceRef,
        follow_up_ref: input.followUpRef,
        request_digest: digest,
      },
    );
    // The link the reads use, written with the audit row in one transaction.
    await tx.$executeRaw(Prisma.sql`
      INSERT INTO public.competency_invalidation_reviews(id,tenant_id,organization_id,invalidation_id,request_digest)
      VALUES(${input.intentId}::uuid,${ctx.tenantId}::uuid,${ctx.organizationId}::uuid,
        ${source.id}::uuid,${digest})`);
    return { id: input.intentId, invalidation_id: source.id };
  });
}
