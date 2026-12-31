/**
 * J160 and J162 (feature 91 J160-J162-SCREENS AC5): what a named approver is
 * shown before deciding. An invalidation voids one component outcome. The award
 * decisions still in force that cite it are listed after it: FR-020 and FR-021
 * leave them unchanged for a follow-up review. Every read carries the tenant
 * and school predicates.
 */
import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  refusingProducerApprovers,
  requireProducerApprover,
  type NamedProducerApprovers,
  type ProducerContext,
  type ProducerStore,
  type ProducerTx,
} from './tvet-producer-governance.helper';

export interface VoidedResult {
  id: string;
  kind: 'component_outcome' | 'award_decision';
  learner: string;
  name: string;
  result: string;
  recorded_by: string | null;
}

export async function invalidationVoidedResults<Tx extends ProducerTx>(
  store: ProducerStore<Tx>,
  ctx: ProducerContext,
  requestId: string,
  query: { afterId?: string; limit?: number },
  approvers: NamedProducerApprovers<Tx> = refusingProducerApprovers,
) {
  await requireProducerApprover(
    ctx,
    'competency_outcome_invalidations',
    '',
    approvers,
  );
  const limit = query.limit ?? 25;
  const after = query.afterId ?? null;
  return store.$transaction(async (tx) => {
    const requests = await tx.$queryRaw<
      Array<{ outcome_id: string; requested_by: string | null }>
    >(Prisma.sql`
      SELECT s.outcome_id, p.full_name AS requested_by
      FROM public.tvet_producer_submissions s
      LEFT JOIN public.profiles p ON p.id=s.author_id AND p.tenant_id=s.tenant_id
      WHERE s.tenant_id=${ctx.tenantId}::uuid AND s.organization_id=${ctx.organizationId}::uuid
        AND s.family='competency_outcome_invalidations' AND s.id=${requestId}::uuid`);
    const found = requests[0];
    if (!found) throw new NotFoundException('Not found');
    const voided = Prisma.sql`
      SELECT o.id, 'component_outcome' AS kind, o.student_id, o.component_key::text AS name,
        o.value::text AS result, st.user_id AS recorded_by
      FROM public.competency_component_outcomes o
      JOIN public.staff st ON st.id=o.assessor_staff_id AND st.tenant_id=o.tenant_id
        AND st.organization_id=o.organization_id
      WHERE o.tenant_id=${ctx.tenantId}::uuid AND o.organization_id=${ctx.organizationId}::uuid
        AND o.id=${found.outcome_id}::uuid
      UNION ALL
      SELECT a.id, 'award_decision', a.student_id, pr.program_name::text, a.decision::text, a.decided_by
      FROM public.competency_award_decisions a
      JOIN public.programs pr ON pr.id=a.program_id AND pr.tenant_id=a.tenant_id
        AND pr.organization_id=a.organization_id
      WHERE a.tenant_id=${ctx.tenantId}::uuid AND a.organization_id=${ctx.organizationId}::uuid
        AND a.evidence_set ? ${found.outcome_id}::text
        AND NOT EXISTS(SELECT 1 FROM public.competency_award_decisions n
          WHERE n.tenant_id=a.tenant_id AND n.organization_id=a.organization_id AND n.supersedes=a.id)`;
    const counted = await tx.$queryRaw<Array<{ total: number }>>(
      Prisma.sql`SELECT count(*)::int AS total FROM (${voided}) v`,
    );
    const rows = await tx.$queryRaw<VoidedResult[]>(Prisma.sql`
      SELECT v.id, v.kind, concat(l.admission_number, ' - ', l.first_name, ' ', l.last_name) AS learner,
        v.name, v.result, p.full_name AS recorded_by
      FROM (${voided}) v
      JOIN public.students l ON l.id=v.student_id AND l.tenant_id=${ctx.tenantId}::uuid
        AND l.organization_id=${ctx.organizationId}::uuid
      LEFT JOIN public.profiles p ON p.id=v.recorded_by AND p.tenant_id=${ctx.tenantId}::uuid
      WHERE ${after}::uuid IS NULL OR (v.kind='award_decision'
        AND (${after}::uuid=${found.outcome_id}::uuid OR v.id>${after}::uuid))
      ORDER BY (v.kind='award_decision'), v.id LIMIT ${limit + 1}`);
    const data = rows.slice(0, limit);
    return {
      requested_by: found.requested_by,
      total: counted[0]?.total ?? 0,
      data,
      next_cursor: rows.length > limit ? data[data.length - 1].id : null,
    };
  });
}

/** Names the programme and certification version each rule request binds. */
export async function describeRuleRequests<
  Row extends { payload: unknown },
  Tx extends ProducerTx,
>(store: ProducerStore<Tx>, ctx: ProducerContext, rows: Row[]) {
  const bound = (row: Row) =>
    (row.payload as { certificationRuleVersionId?: string } | null)
      ?.certificationRuleVersionId;
  const ids = rows.map(bound).filter((id): id is string => Boolean(id));
  const found = ids.length
    ? await store.$transaction((tx) =>
        tx.$queryRaw<
          Array<{
            id: string;
            version_no: number;
            source: string;
            programme: string;
          }>
        >(Prisma.sql`
          SELECT c.id, c.version_no, c.source_document_ref AS source, p.program_name AS programme
          FROM public.certification_rule_versions c
          JOIN public.programs p ON p.id=c.programme_id AND p.tenant_id=c.tenant_id
            AND p.organization_id=c.organization_id
          WHERE c.tenant_id=${ctx.tenantId}::uuid AND c.organization_id=${ctx.organizationId}::uuid
            AND c.id IN (${Prisma.join(ids.map((id) => Prisma.sql`${id}::uuid`))})
          ORDER BY c.id LIMIT 100`),
      )
    : [];
  const byId = new Map(found.map((row) => [row.id, row]));
  return rows.map((row) => {
    const match = byId.get(bound(row) ?? '');
    return {
      ...row,
      subject: match
        ? {
            programme: match.programme,
            certification_version: `Version ${match.version_no}: ${match.source}`,
          }
        : null,
    };
  });
}
