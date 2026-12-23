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

/** Feature 92 FR-018: names an attachment and a partner; restates no fact. */
export type PlacementRecordPublication = ProducerDecision & {
  attachmentId: string;
  partnerId: string;
  baseVersion: number;
  withdrawn: boolean;
};

/** The attachment, its learner, programme and the partner are all this scope's;
 * the learner concerned takes no part. */
export async function assertPlacementRecordSource(
  tx: ProducerTx,
  ctx: ProducerContext,
  input: PlacementRecordPublication,
  persons: string[],
): Promise<void> {
  const rows = await tx.$queryRaw<
    Array<{ site_partner_id: string | null; profile_id: string | null }>
  >(Prisma.sql`
    SELECT a.site_partner_id, s.profile_id FROM public.industry_attachments a
    JOIN public.students s ON s.tenant_id=a.tenant_id AND s.id=a.student_id
    JOIN public.student_program_enrollments e ON e.tenant_id=a.tenant_id
      AND e.id=a.enrollment_id AND e.student_id=a.student_id
    JOIN public.programs g ON g.tenant_id=a.tenant_id AND g.id=e.program_id
    JOIN public.industry_partners p ON p.tenant_id=a.tenant_id AND p.id=${input.partnerId}::uuid
    WHERE a.tenant_id=${ctx.tenantId}::uuid AND a.id=${input.attachmentId}::uuid
      AND s.organization_id=${ctx.organizationId}::uuid
      AND g.organization_id=${ctx.organizationId}::uuid`);
  if (!rows[0]) producerRefusal('PLACEMENT.RECORD.SOURCE_REQUIRED');
  if (rows[0].profile_id !== null && persons.includes(rows[0].profile_id))
    throw new ForbiddenException({ code: 'PLACEMENT.RECORD.SUBJECT_REFUSED' });
  const site = rows[0].site_partner_id;
  if (site !== null && site !== input.partnerId)
    producerRefusal('PLACEMENT.RECORD.PARTNER_MISMATCH');
}

export async function publishPlacementRecord<Tx extends ProducerTx>(
  store: ProducerStore<Tx>,
  ctx: ProducerContext,
  input: PlacementRecordPublication,
  approvers: NamedProducerApprovers<Tx> = refusingProducerApprovers,
): Promise<void> {
  validateProducerDecision(input);
  await store.$transaction(async (tx) => {
    await lockProducer(tx, ctx, 'placement_records');
    await requireProducerApprover(
      ctx,
      'placement_records',
      input.authorId,
      approvers,
      tx,
    );
    await assertPlacementRecordSource(tx, ctx, input, [
      ctx.actorId,
      input.authorId,
    ]);
    const latest = await tx.$queryRaw<Array<{ version_no: number }>>(Prisma.sql`
      SELECT version_no FROM public.tvet_placement_record_versions
      WHERE tenant_id=${ctx.tenantId}::uuid AND organization_id=${ctx.organizationId}::uuid
        AND attachment_id=${input.attachmentId}::uuid
      ORDER BY version_no DESC LIMIT 1`);
    if ((latest[0]?.version_no ?? 0) !== input.baseVersion) producerConflict();
    await tx.$executeRaw(Prisma.sql`
      INSERT INTO public.tvet_placement_record_versions
        (id,tenant_id,organization_id,attachment_id,partner_id,version_no,withdrawn,
         effective_from,effective_until,published_by,reason,evidence_ref)
      VALUES (${input.intentId}::uuid,${ctx.tenantId}::uuid,${ctx.organizationId}::uuid,
        ${input.attachmentId}::uuid,${input.partnerId}::uuid,${input.baseVersion + 1},${input.withdrawn},
        ${input.effectiveFrom}::timestamptz,${input.effectiveUntil}::timestamptz,${ctx.actorId}::uuid,
        ${input.reason},${input.evidenceRef})`);
    await auditProducer(tx, ctx, 'placement_records', input.intentId, {
      attachment_id: input.attachmentId,
      version_no: input.baseVersion + 1,
    });
  });
}
