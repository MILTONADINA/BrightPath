import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { AcademicStructureRefusalException } from './academic-structure.helper';
import { RESPONSIBLE_ACTOR_LIMIT } from './dto/academic-structure.dto';
import {
  assigneesCountingAt,
  type AssignmentReaderClient,
} from '../teacher/teaching-assignee.helper';

/**
 * BP-ASSESSMENT-DEFINE-001 FR-002 (US-02.2): responsible actors of a definition version.
 *
 * Every named actor must hold a LIVE assignment for the same subject, cohort and period in the
 * same tenant and school leaf: an ACTIVE class section of the cohort whose class belongs to the
 * school and to the academic year of the period (the same predicate as
 * hasLiveSubjectCohortAssignment in academic-structure.helper.ts). Any actor that does not is a
 * RESPONSIBLE_ACTOR_INVALID refusal raised BEFORE any write, inside the mutation transaction,
 * so it is a proven no-effect outcome. Actor rows are written in the same transaction as their
 * version. Every query predicates tenant_id and the school organization_id (Prisma bypasses RLS).
 */

/**
 * Descriptive label stored with each actor row. The spec names no actor roles, so the label
 * records the fact that was verified (a subject/cohort assignment); it never grants authority.
 */
export const RESPONSIBLE_ACTOR_ROLE_LABEL = 'SUBJECT_COHORT_ASSIGNEE';

type Tx = Prisma.TransactionClient;
type Reader = Tx | PrismaService;

export interface ResponsibleActorTarget {
  responsible_actor_ids: string[];
  subject_id: string;
  cohort_id: string;
  period_id: string;
}

/** Sorted, de-duplicated ids: the stored set and the digest-visible set are the same set. */
export function normaliseActorIds(ids: readonly string[]): string[] {
  return [...new Set(ids)].sort();
}

/**
 * Refuses unless 1..RESPONSIBLE_ACTOR_LIMIT distinct actors are named and every one holds a live
 * assignment for the target. Returns the normalised id list to store.
 */
export async function assertResponsibleActorsLive(
  tx: Pick<Tx, 'class_subjects' | 'terms'> & AssignmentReaderClient,
  tenantId: string,
  organizationId: string,
  target: ResponsibleActorTarget,
): Promise<string[]> {
  const raw = Array.isArray(target.responsible_actor_ids)
    ? target.responsible_actor_ids
    : [];
  const ids = normaliseActorIds(raw);
  if (
    ids.length === 0 ||
    ids.length !== raw.length ||
    ids.length > RESPONSIBLE_ACTOR_LIMIT
  ) {
    throw new AcademicStructureRefusalException('RESPONSIBLE_ACTOR_INVALID');
  }
  const period = await tx.terms.findFirst({
    where: { id: target.period_id, tenant_id: tenantId },
    select: { academic_year_id: true },
  });
  if (!period) {
    throw new AcademicStructureRefusalException('RESPONSIBLE_ACTOR_INVALID');
  }
  const rows = await tx.class_subjects.findMany({
    where: {
      tenant_id: tenantId,
      subject_id: target.subject_id,
      teacher_id: { in: ids },
      class_sections: {
        is_active: true,
        class_id: target.cohort_id,
        tenant_id: tenantId,
        classes: {
          organization_id: organizationId,
          tenant_id: tenantId,
          academic_year_id: period.academic_year_id,
        },
      },
    },
    select: { teacher_id: true },
    // Bounded: one row per (section, actor); sections of one cohort are few.
    take: RESPONSIBLE_ACTOR_LIMIT * 50,
  });
  // Feature 31 FR-001: a stale assignment makes nobody responsible.
  const live = await assigneesCountingAt(
    tx,
    tenantId,
    organizationId,
    rows.flatMap((row) => (row.teacher_id ? [row.teacher_id] : [])),
  );
  if (ids.some((id) => !live.has(id))) {
    throw new AcademicStructureRefusalException('RESPONSIBLE_ACTOR_INVALID');
  }
  return ids;
}

/** Writes the actor rows of one version on the version's own transaction client. */
export async function writeResponsibleActors(
  tx: Pick<Tx, 'assessment_definition_version_actors'>,
  tenantId: string,
  organizationId: string,
  definitionVersionId: string,
  actorIds: readonly string[],
): Promise<void> {
  await tx.assessment_definition_version_actors.createMany({
    data: actorIds.map((actorId) => ({
      tenant_id: tenantId,
      organization_id: organizationId,
      definition_version_id: definitionVersionId,
      actor_id: actorId,
      role_label: RESPONSIBLE_ACTOR_ROLE_LABEL,
    })),
  });
}

/** Actor ids per version id, for a bounded set of versions of one school. */
export async function actorIdsByVersion(
  reader: Pick<Reader, 'assessment_definition_version_actors'>,
  tenantId: string,
  organizationId: string,
  versionIds: readonly string[],
): Promise<Map<string, string[]>> {
  const out = new Map<string, string[]>();
  if (versionIds.length === 0) return out;
  const rows = await reader.assessment_definition_version_actors.findMany({
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      definition_version_id: { in: [...versionIds] },
    },
    select: { definition_version_id: true, actor_id: true },
    orderBy: [{ definition_version_id: 'asc' }, { actor_id: 'asc' }],
    take: versionIds.length * RESPONSIBLE_ACTOR_LIMIT,
  });
  for (const row of rows) {
    const list = out.get(row.definition_version_id) ?? [];
    list.push(row.actor_id);
    out.set(row.definition_version_id, list);
  }
  return out;
}
