/**
 * J160 and J162 (feature 91 J160-J162-SCREENS AC2): the lists the two request
 * forms choose from. Every query carries the tenant and school predicates, is
 * bounded, and offers only what the producer write would accept.
 */
import { Prisma } from '@prisma/client';
import type {
  ProducerContext,
  ProducerStore,
  ProducerTx,
} from './tvet-producer-governance.helper';

const LIMIT = 100;

/** A literal match: `%`, `_` and `\` in a search term match themselves. */
const contains = (term: string) =>
  `%${term.replace(/[\\%_]/g, (found) => `\\${found}`)}%`;

export function competencyRuleChoices<Tx extends ProducerTx>(
  store: ProducerStore<Tx>,
  ctx: ProducerContext,
  programmeId?: string,
) {
  return store.$transaction(async (tx) => {
    // Publication refuses a source another person authored (FR-018).
    const programmes = await tx.$queryRaw<
      Array<{ id: string; name: string }>
    >(Prisma.sql`
      SELECT DISTINCT p.id, p.program_name AS name
      FROM public.certification_rule_versions c
      JOIN public.programs p ON p.id=c.programme_id AND p.tenant_id=c.tenant_id
        AND p.organization_id=c.organization_id
      WHERE c.tenant_id=${ctx.tenantId}::uuid AND c.organization_id=${ctx.organizationId}::uuid
        AND c.created_by=${ctx.actorId}::uuid
      ORDER BY name, id LIMIT ${LIMIT}`);
    const versions = programmeId
      ? await tx.$queryRaw<
          Array<{ id: string; version_no: number; source: string }>
        >(Prisma.sql`
          SELECT c.id, c.version_no, c.source_document_ref AS source
          FROM public.certification_rule_versions c
          WHERE c.tenant_id=${ctx.tenantId}::uuid AND c.organization_id=${ctx.organizationId}::uuid
            AND c.programme_id=${programmeId}::uuid AND c.created_by=${ctx.actorId}::uuid
          ORDER BY c.version_no DESC LIMIT ${LIMIT}`)
      : [];
    return { programmes, certification_rule_versions: versions };
  });
}

export function outcomeInvalidationChoices<Tx extends ProducerTx>(
  store: ProducerStore<Tx>,
  ctx: ProducerContext,
  query: { search?: string; studentId?: string },
) {
  const search = query.search?.trim() ? contains(query.search.trim()) : null;
  // J160-INVALIDATION-CHOICES: approval requires the drafter to be the
  // outcome's recording assessor (tvet-outcome-invalidation.helper.ts), and
  // one outcome is voided once. Nothing else is offered.
  const approvable = Prisma.sql`EXISTS(SELECT 1 FROM public.staff st
      WHERE st.id=o.assessor_staff_id AND st.tenant_id=o.tenant_id
        AND st.organization_id=o.organization_id AND st.user_id=${ctx.actorId}::uuid)
    AND NOT EXISTS(SELECT 1 FROM public.competency_outcome_invalidations i
      WHERE i.tenant_id=o.tenant_id AND i.outcome_id=o.id)`;
  return store.$transaction(async (tx) => {
    const learners = await tx.$queryRaw<
      Array<{ id: string; label: string }>
    >(Prisma.sql`
      SELECT l.id, concat(l.admission_number, ' - ', l.first_name, ' ', l.last_name) AS label
      FROM public.students l
      WHERE l.tenant_id=${ctx.tenantId}::uuid AND l.organization_id=${ctx.organizationId}::uuid
        AND l.deleted_at IS NULL
        AND EXISTS(SELECT 1 FROM public.competency_component_outcomes o WHERE o.tenant_id=l.tenant_id
          AND o.organization_id=l.organization_id AND o.student_id=l.id AND ${approvable})
        AND (${search}::text IS NULL
          OR concat(l.admission_number, ' ', l.first_name, ' ', l.last_name) ILIKE ${search}::text)
      ORDER BY l.admission_number, l.id LIMIT 25`);
    const outcomes = query.studentId
      ? await tx.$queryRaw<
          Array<{
            id: string;
            rule_version_id: string;
            component_key: string;
            value: string;
            recorded_at: Date;
          }>
        >(Prisma.sql`
          SELECT o.id, o.rule_version_id, o.component_key, o.value, o.recorded_at
          FROM public.competency_component_outcomes o
          WHERE o.tenant_id=${ctx.tenantId}::uuid AND o.organization_id=${ctx.organizationId}::uuid
            AND o.student_id=${query.studentId}::uuid
            AND ${approvable}
          ORDER BY o.recorded_at DESC, o.id LIMIT ${LIMIT}`)
      : [];
    return { learners, outcomes };
  });
}
