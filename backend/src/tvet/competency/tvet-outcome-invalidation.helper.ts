import { Prisma } from '@prisma/client';
import {
  auditProducer,
  lockProducer,
  producerConflict,
  producerDigest,
  producerRefusal,
  refusingProducerApprovers,
  requireProducerApprover,
  validateProducerDecision,
  type NamedProducerApprovers,
  type ProducerContext,
  type ProducerDecision,
  type ProducerStore,
  type ProducerTx,
} from './tvet-producer-governance.helper';

export interface CompetencyInvalidation extends ProducerDecision {
  outcomeId: string;
  expectedRuleVersionId: string;
}
interface InvalidationRow {
  id: string;
  outcome_id: string;
  request_digest: string | null;
}
/** J162: void evidence, retain the original and require downstream human review.
 * Pattern: tvet-logbook-correct.helper.ts:47-76 (correction + atomic audit).
 */
export async function invalidateCompetencyOutcome<Tx extends ProducerTx>(
  store: ProducerStore<Tx>,
  ctx: ProducerContext,
  input: CompetencyInvalidation,
  approvers: NamedProducerApprovers<Tx> = refusingProducerApprovers,
  at = new Date(),
): Promise<InvalidationRow> {
  validateProducerDecision(input);
  if (input.effectiveFrom > at || input.effectiveUntil !== null)
    producerRefusal('COMPETENCY.INVALIDATION.WINDOW_UNSUPPORTED');
  const digest = producerDigest(ctx, input);
  return store.$transaction(async (tx) => {
    await lockProducer(tx, ctx, 'competency_outcome_invalidations');
    await requireProducerApprover(
      ctx,
      'competency_outcome_invalidations',
      input.authorId,
      approvers,
      tx,
    );
    const source = await tx.$queryRaw<
      Array<{
        student_id: string;
        rule_version_id: string;
        author_id: string;
        subject_id: string | null;
      }>
    >(Prisma.sql`
      SELECT o.student_id, o.rule_version_id, s.user_id AS author_id, l.profile_id AS subject_id
      FROM public.competency_component_outcomes o
      JOIN public.staff s ON s.id=o.assessor_staff_id AND s.tenant_id=o.tenant_id AND s.organization_id=o.organization_id
      JOIN public.students l ON l.id=o.student_id AND l.tenant_id=o.tenant_id AND l.organization_id=o.organization_id
      WHERE o.tenant_id=${ctx.tenantId}::uuid AND o.organization_id=${ctx.organizationId}::uuid AND o.id=${input.outcomeId}::uuid`);
    const outcome = source[0];
    if (
      !outcome ||
      outcome.rule_version_id !== input.expectedRuleVersionId ||
      outcome.author_id !== input.authorId ||
      outcome.subject_id === ctx.actorId
    ) {
      producerRefusal('COMPETENCY.INVALIDATION.SOURCE_REQUIRED');
    }
    const prior = await tx.$queryRaw<InvalidationRow[]>(Prisma.sql`
      SELECT i.id, i.outcome_id, a.changes->'evidence'->>'request_digest' AS request_digest
      FROM public.competency_outcome_invalidations i
      LEFT JOIN public.audit_logs a ON a.tenant_id=i.tenant_id AND a.school_id=i.organization_id
        AND a.resource_id=i.id AND a.resource_type='competency_outcome_invalidations'
      WHERE i.tenant_id=${ctx.tenantId}::uuid AND i.organization_id=${ctx.organizationId}::uuid
        AND (i.outcome_id=${input.outcomeId}::uuid OR i.id=${input.intentId}::uuid) LIMIT 2`);
    if (prior.length) {
      if (
        prior.length !== 1 ||
        prior[0].id !== input.intentId ||
        prior[0].request_digest !== digest
      )
        producerConflict();
      return prior[0];
    }
    await tx.$executeRaw(Prisma.sql`
      INSERT INTO public.competency_outcome_invalidations(id,tenant_id,organization_id,outcome_id,reason,invalidated_by)
      VALUES(${input.intentId}::uuid,${ctx.tenantId}::uuid,${ctx.organizationId}::uuid,
        ${input.outcomeId}::uuid,${input.reason},${ctx.actorId}::uuid)`);
    await auditProducer(
      tx,
      ctx,
      'competency_outcome_invalidations',
      input.intentId,
      {
        request_digest: digest,
        source_evidence_ref: input.evidenceRef,
        author_id: outcome.author_id,
        effective_from: input.effectiveFrom.toISOString(),
        effective_until: null,
        rule_version_id: outcome.rule_version_id,
        student_id: outcome.student_id,
        downstream_review: 'REQUIRED',
      },
    );
    return {
      id: input.intentId,
      outcome_id: input.outcomeId,
      request_digest: digest,
    };
  });
}
