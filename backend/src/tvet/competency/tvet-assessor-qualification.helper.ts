import { ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  auditProducer,
  lockProducer,
  producerConflict,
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

/** Feature 91 FR-022: a grant appends one qualification row; a withdrawal appends
 * a record naming it. Every value comes from the request. */
export type AssessorQualificationChange = ProducerDecision &
  (
    | {
        action: 'grant';
        staffId: string;
        ruleVersionId: string | null;
        unitKey: string | null;
        external: boolean;
      }
    | { action: 'withdraw'; qualificationId: string }
  );

const sourceRequired = () =>
  producerRefusal('COMPETENCY.QUALIFICATION.SOURCE_REQUIRED');

async function subjectStaffId(
  tx: ProducerTx,
  ctx: ProducerContext,
  input: AssessorQualificationChange,
): Promise<string> {
  if (input.action === 'grant') return input.staffId;
  const rows = await tx.$queryRaw<Array<{ staff_id: string }>>(Prisma.sql`
    SELECT staff_id FROM public.competency_assessor_qualifications
    WHERE tenant_id=${ctx.tenantId}::uuid AND organization_id=${ctx.organizationId}::uuid
      AND id=${input.qualificationId}::uuid`);
  return rows[0]?.staff_id ?? sourceRequired();
}

/** The assessor concerned takes no part; staff must belong to this school. */
export async function assertQualificationSubject(
  tx: ProducerTx,
  ctx: ProducerContext,
  input: AssessorQualificationChange,
  persons: string[],
): Promise<void> {
  const staffId = await subjectStaffId(tx, ctx, input);
  const rows = await tx.$queryRaw<
    Array<{ user_id: string | null; deleted_at: Date | null }>
  >(Prisma.sql`
    SELECT user_id, deleted_at FROM public.staff
    WHERE tenant_id=${ctx.tenantId}::uuid AND organization_id=${ctx.organizationId}::uuid
      AND id=${staffId}::uuid`);
  if (!rows[0] || (input.action === 'grant' && rows[0].deleted_at !== null))
    sourceRequired();
  if (rows[0].user_id !== null && persons.includes(rows[0].user_id))
    throw new ForbiddenException({
      code: 'COMPETENCY.QUALIFICATION.SUBJECT_REFUSED',
    });
}

export async function publishAssessorQualification<Tx extends ProducerTx>(
  store: ProducerStore<Tx>,
  ctx: ProducerContext,
  input: AssessorQualificationChange,
  approvers: NamedProducerApprovers<Tx> = refusingProducerApprovers,
): Promise<void> {
  validateProducerDecision(input);
  await store.$transaction(async (tx) => {
    await lockProducer(tx, ctx, 'competency_assessor_qualifications');
    await requireProducerApprover(
      ctx,
      'competency_assessor_qualifications',
      input.authorId,
      approvers,
      tx,
    );
    await assertQualificationSubject(tx, ctx, input, [
      ctx.actorId,
      input.authorId,
    ]);
    if (input.action === 'grant') await appendGrant(tx, ctx, input);
    else await appendWithdrawal(tx, ctx, input);
    await auditProducer(
      tx,
      ctx,
      'competency_assessor_qualifications',
      input.intentId,
      { action: input.action, evidence_ref: input.evidenceRef },
    );
  });
}

async function appendGrant(
  tx: ProducerTx,
  ctx: ProducerContext,
  input: Extract<AssessorQualificationChange, { action: 'grant' }>,
) {
  if (input.ruleVersionId !== null) {
    const rules = await tx.$queryRaw<unknown[]>(Prisma.sql`
      SELECT id FROM public.competency_rule_versions
      WHERE tenant_id=${ctx.tenantId}::uuid AND organization_id=${ctx.organizationId}::uuid
        AND id=${input.ruleVersionId}::uuid AND approved_at IS NOT NULL`);
    if (!rules.length) sourceRequired();
  }
  await tx.$executeRaw(Prisma.sql`
    INSERT INTO public.competency_assessor_qualifications
      (id,tenant_id,organization_id,staff_id,rule_version_id,unit_key,valid_from,valid_until,external,granted_by)
    VALUES (${input.intentId}::uuid,${ctx.tenantId}::uuid,${ctx.organizationId}::uuid,
      ${input.staffId}::uuid,${input.ruleVersionId}::uuid,${input.unitKey},
      ${input.effectiveFrom}::timestamptz,${input.effectiveUntil}::timestamptz,
      ${input.external},${ctx.actorId}::uuid)`);
}

async function appendWithdrawal(
  tx: ProducerTx,
  ctx: ProducerContext,
  input: Extract<AssessorQualificationChange, { action: 'withdraw' }>,
) {
  const prior = await tx.$queryRaw<unknown[]>(Prisma.sql`
    SELECT id FROM public.competency_assessor_qualification_withdrawals
    WHERE tenant_id=${ctx.tenantId}::uuid AND organization_id=${ctx.organizationId}::uuid
      AND qualification_id=${input.qualificationId}::uuid`);
  if (prior.length) producerConflict();
  await tx.$executeRaw(Prisma.sql`
    INSERT INTO public.competency_assessor_qualification_withdrawals
      (id,tenant_id,organization_id,qualification_id,effective_from,withdrawn_by,reason,evidence_ref)
    VALUES (${input.intentId}::uuid,${ctx.tenantId}::uuid,${ctx.organizationId}::uuid,
      ${input.qualificationId}::uuid,${input.effectiveFrom}::timestamptz,${ctx.actorId}::uuid,
      ${input.reason},${input.evidenceRef})`);
}
