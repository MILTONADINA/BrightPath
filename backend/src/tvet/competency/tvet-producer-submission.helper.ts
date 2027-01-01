import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { beforeWrite } from '../../common/errors/before-write.helper';
import {
  applyProducerEffect,
  assertProducerDraft,
  assertProducerNamedDrafter,
} from './tvet-producer-effect.helper';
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
import {
  assertSubmittedRequest,
  recomposedRow,
  storedSubmission,
} from './tvet-producer-submission-stored';
import {
  decodeProducerSubmission,
  type ProducerFamily,
  type ProducerGate,
  type ProducerReview,
  type ProducerReviewRow,
  type ProducerSubmission,
  type ProducerSubmissionRow,
} from './tvet-producer-submission.types';

export async function loadProducerSubmission(
  tx: ProducerTx,
  ctx: ProducerContext,
  id: string,
): Promise<ProducerSubmissionRow> {
  const rows = await tx.$queryRaw<ProducerSubmissionRow[]>(Prisma.sql`
    SELECT s.id, s.family, s.author_id, s.payload, s.request_digest,
      s.action, s.attachment_id, s.base_version, s.certification_rule_version_id,
      s.expected_rule_version_id, s.external, s.outcome_id, s.partner_id,
      s.effective_from, s.effective_until,
      s.programme_id, s.qualification_id, s.rule_key, s.rule_version_id,
      s.staff_id, s.unit_key, s.withdrawn,
      r.id AS review_id, r.decision, r.reviewer_id, r.reason AS review_reason,
      r.evidence_ref AS review_evidence_ref, r.created_at AS reviewed_at
    FROM public.tvet_producer_submissions s
    LEFT JOIN public.tvet_producer_reviews r ON r.tenant_id=s.tenant_id
      AND r.organization_id=s.organization_id AND r.submission_id=s.id
    WHERE s.tenant_id=${ctx.tenantId}::uuid AND s.organization_id=${ctx.organizationId}::uuid
      AND s.id=${id}::uuid`);
  if (!rows[0]) throw new NotFoundException('Not found');
  return recomposedRow(rows[0]);
}
/** Creator handoff: a request is immutable and has no effect before approval.
 * Reuses the version-append + transaction/audit pattern from
 * institution-rules-certification.service.ts:79-107; A1-A4, feature 91 FR-016.
 * Only server-resolved contexts may call this internal boundary.
 */
export async function submitProducerRequest<Tx extends ProducerTx>(
  store: ProducerStore<Tx>,
  ctx: ProducerContext,
  submission: ProducerSubmission,
  gate?: ProducerGate<Tx>,
) {
  const payload = JSON.parse(
    JSON.stringify(submission.input),
  ) as Prisma.JsonValue;
  const normalized = decodeProducerSubmission(submission.family, payload);
  if (normalized.input.authorId !== ctx.actorId)
    producerRefusal('PRODUCER.SUBMISSION.AUTHOR_MISMATCH');
  const digest = producerDigest(ctx, normalized);
  return store.$transaction(async (tx) => {
    await lockProducer(tx, ctx, 'producer_submission');
    await gate?.authority(tx);
    const prior = await tx.$queryRaw<
      Array<{ request_digest: string }>
    >(Prisma.sql`
      SELECT request_digest FROM public.tvet_producer_submissions
      WHERE tenant_id=${ctx.tenantId}::uuid AND organization_id=${ctx.organizationId}::uuid
        AND id=${normalized.input.intentId}::uuid`);
    if (prior[0]) {
      if (prior[0].request_digest !== digest)
        await beforeWrite(() => Promise.resolve(producerConflict()));
      return loadProducerSubmission(tx, ctx, normalized.input.intentId);
    }
    await beforeWrite(async () => {
      await assertProducerDraft(tx, ctx, normalized);
      await gate?.effect(tx, normalized);
    });
    // A gated family orders its drafts: the time is taken after the lock.
    const stamp = gate
      ? [Prisma.sql`,created_at`, Prisma.sql`,clock_timestamp()`]
      : [Prisma.empty, Prisma.empty];
    const { columns: c, payload: kept } = storedSubmission(normalized);
    await tx.$executeRaw(Prisma.sql`
      INSERT INTO public.tvet_producer_submissions
        (id,tenant_id,organization_id,family,author_id,payload,request_digest,
         action,attachment_id,base_version,certification_rule_version_id,
         expected_rule_version_id,external,outcome_id,partner_id,programme_id,
         effective_from,effective_until,
         qualification_id,rule_key,rule_version_id,staff_id,unit_key,withdrawn${stamp[0]})
      VALUES (${normalized.input.intentId}::uuid,${ctx.tenantId}::uuid,${ctx.organizationId}::uuid,
        ${normalized.family},${ctx.actorId}::uuid,${JSON.stringify(kept)}::jsonb,${digest},
        ${c.action},${c.attachment_id}::uuid,${c.base_version}::int,${c.certification_rule_version_id}::uuid,
        ${c.expected_rule_version_id}::uuid,${c.external}::boolean,${c.outcome_id}::uuid,${c.partner_id}::uuid,${c.programme_id}::uuid,
        ${c.effective_from}::timestamptz,${c.effective_until}::timestamptz,
        ${c.qualification_id}::uuid,${c.rule_key},${c.rule_version_id}::uuid,${c.staff_id}::uuid,${c.unit_key},${c.withdrawn}::boolean${stamp[1]})`);
    await auditProducer(
      tx,
      ctx,
      'tvet_producer_submissions',
      normalized.input.intentId,
      {
        family: normalized.family,
        request_digest: digest,
      },
    );
    return loadProducerSubmission(tx, ctx, normalized.input.intentId);
  });
}
/** Independent reviewer acts on the stored request, never a replacement payload.
 * Effect + immutable review + audit commit together; rejection creates no effect.
 */
export async function reviewProducerRequest<Tx extends ProducerTx>(
  store: ProducerStore<Tx>,
  ctx: ProducerContext,
  review: ProducerReview,
  approvers: NamedProducerApprovers<Tx> = refusingProducerApprovers,
  expectedFamily?: ProducerFamily,
  gate?: ProducerGate<Tx>,
) {
  if (
    !review.reason.trim() ||
    !review.evidenceRef.trim() ||
    !['approve', 'reject'].includes(review.decision)
  )
    producerRefusal('PRODUCER.REVIEW.PROVENANCE_REQUIRED');
  const digest = producerDigest(ctx, review);
  return store.$transaction(async (tx) => {
    await lockProducer(tx, ctx, 'producer_submission');
    await gate?.authority(tx);
    const row = await beforeWrite(async () => {
      const found = await loadProducerSubmission(tx, ctx, review.submissionId);
      if (expectedFamily && found.family !== expectedFamily)
        throw new NotFoundException('Not found');
      return found;
    });
    await beforeWrite(async () => {
      await assertProducerNamedDrafter(
        ctx,
        row.family,
        row.author_id,
        approvers,
        tx,
      );
      await requireProducerApprover(
        ctx,
        row.family,
        row.author_id,
        approvers,
        tx,
      );
    });
    const prior = await tx.$queryRaw<ProducerReviewRow[]>(Prisma.sql`
      SELECT id,submission_id,decision,request_digest FROM public.tvet_producer_reviews
      WHERE tenant_id=${ctx.tenantId}::uuid AND organization_id=${ctx.organizationId}::uuid
        AND (id=${review.intentId}::uuid OR submission_id=${row.id}::uuid)`);
    if (prior.length) {
      if (
        prior.length !== 1 ||
        prior[0].id !== review.intentId ||
        prior[0].request_digest !== digest
      )
        await beforeWrite(() => Promise.resolve(producerConflict()));
      return prior[0];
    }
    const stored = decodeProducerSubmission(row.family, row.payload);
    assertSubmittedRequest(ctx, row, stored);
    // The person concerned takes no part in a rejection either.
    await beforeWrite(async () => {
      await assertProducerDraft(tx, ctx, stored);
      await gate?.effect(tx, stored, review);
    });
    if (review.decision === 'approve') {
      const atomicStore: ProducerStore<Tx> = {
        $transaction: (work) => work(tx),
      };
      await applyProducerEffect(atomicStore, ctx, stored, approvers);
    }
    const created = await tx.$queryRaw<ProducerReviewRow[]>(Prisma.sql`
      INSERT INTO public.tvet_producer_reviews
        (id,tenant_id,organization_id,submission_id,reviewer_id,decision,reason,evidence_ref,request_digest)
      VALUES (${review.intentId}::uuid,${ctx.tenantId}::uuid,${ctx.organizationId}::uuid,
        ${row.id}::uuid,${ctx.actorId}::uuid,${review.decision},${review.reason},${review.evidenceRef},${digest})
      RETURNING id,submission_id,decision,request_digest`);
    await auditProducer(tx, ctx, 'tvet_producer_reviews', review.intentId, {
      submission_id: row.id,
      decision: review.decision,
      request_digest: digest,
    });
    return created[0];
  });
}
/** Exact retained request/review page. Creator sees only their own; reviewers
 * require the family port. UUID cursor is stable, exclusive and max 100.
 */
export async function listProducerRequests<Tx extends ProducerTx>(
  store: ProducerStore<Tx>,
  ctx: ProducerContext,
  family: ProducerFamily,
  query: { afterId?: string; limit?: number; own?: boolean },
  approvers: NamedProducerApprovers<Tx> = refusingProducerApprovers,
) {
  if (!query.own) await requireProducerApprover(ctx, family, '', approvers);
  const limit = query.limit ?? 25;
  if (!Number.isInteger(limit) || limit < 1 || limit > 100)
    producerRefusal('PRODUCER.REVIEW.QUERY_INVALID');
  return store.$transaction(async (tx) => {
    const rows = await tx.$queryRaw<ProducerSubmissionRow[]>(Prisma.sql`
      SELECT s.id,s.family,s.author_id,s.payload,s.request_digest,
        s.action,s.attachment_id,s.base_version,s.certification_rule_version_id,
        s.expected_rule_version_id,s.external,s.outcome_id,s.partner_id,s.programme_id,
        s.effective_from,s.effective_until,
        s.qualification_id,s.rule_key,s.rule_version_id,s.staff_id,s.unit_key,s.withdrawn,
        r.id AS review_id,r.decision,
        r.reviewer_id,r.reason AS review_reason,r.evidence_ref AS review_evidence_ref,r.created_at AS reviewed_at
      FROM public.tvet_producer_submissions s
      LEFT JOIN public.tvet_producer_reviews r ON r.tenant_id=s.tenant_id
        AND r.organization_id=s.organization_id AND r.submission_id=s.id
      WHERE s.tenant_id=${ctx.tenantId}::uuid AND s.organization_id=${ctx.organizationId}::uuid
        AND s.family=${family} AND (${!query.own} OR s.author_id=${ctx.actorId}::uuid)
        AND (${query.afterId ?? null}::uuid IS NULL OR s.id>${query.afterId ?? null}::uuid)
      ORDER BY s.id ASC LIMIT ${limit + 1}`);
    const data = rows.slice(0, limit).map(recomposedRow);
    return {
      data,
      next_cursor: rows.length > limit ? data[data.length - 1].id : null,
    };
  });
}
