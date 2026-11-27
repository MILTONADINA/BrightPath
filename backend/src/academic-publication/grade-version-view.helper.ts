import { PrismaService } from '../prisma/prisma.service';
import type { AcademicActor } from './academic-publication-actor.helper';
import type { GradeVersionRow } from './grade-version-store.helper';

/**
 * Output shapes of the grade lifecycle (FR-001, FR-018, US-01.1).
 *
 * Every response is built from an explicit ALLOWLIST, so no rank, class
 * position, inferred ability, conduct, risk or progression field can ride
 * along, and an unentered score is shown as NOT_ENTERED, never as zero.
 * Decimals serialize as strings.
 */
export const FORBIDDEN_GRADE_OUTPUT_KEYS: readonly string[] = [
  'rank',
  'position',
  'class_position',
  'form_rank',
  'peer_rank',
  'percentile',
  'ability',
  'inferred_ability',
  'conduct',
  'risk',
  'risk_label',
  'progression',
  'promotion',
  'promoted',
];

export interface GradeVersionView {
  id: string;
  assessment_id: string;
  learner_id: string;
  version: number;
  state: string;
  source: string;
  value: string | null;
  value_status: 'NOT_ENTERED' | 'ENTERED';
  max_value: string;
  base_version: number | null;
  supersedes_version_id: string | null;
  correction_of_version_id: string | null;
  appeal_id: string | null;
  reason: string | null;
  acted_by: string;
  acted_at: string;
}

export function toGradeVersionView(row: GradeVersionRow): GradeVersionView {
  return {
    id: row.id,
    assessment_id: row.assessment_id,
    learner_id: row.learner_id,
    version: row.version,
    state: row.state,
    source: row.source,
    value: row.value === null ? null : row.value.toString(),
    value_status: row.value === null ? 'NOT_ENTERED' : 'ENTERED',
    max_value: row.max_value.toString(),
    base_version: row.base_version,
    supersedes_version_id: row.supersedes_version_id,
    correction_of_version_id: row.correction_of_version_id,
    appeal_id: row.appeal_id,
    reason: row.reason,
    acted_by: row.acted_by,
    acted_at: row.acted_at.toISOString(),
  };
}

/** Load one version in scope and project it. */
export async function loadVersionView(
  prisma: PrismaService,
  actor: AcademicActor,
  id: string,
): Promise<GradeVersionView> {
  const row = await prisma.grade_versions.findFirstOrThrow({
    where: {
      id,
      tenant_id: actor.tenantId,
      organization_id: actor.organizationId,
    },
  });
  return toGradeVersionView(row);
}

/** True when an output object carries any forbidden rank/ability/risk key. */
export function findForbiddenGradeKeys(output: unknown): string[] {
  const found = new Set<string>();
  const visit = (value: unknown) => {
    if (Array.isArray(value)) return value.forEach(visit);
    if (value === null || typeof value !== 'object') return;
    for (const [key, nested] of Object.entries(value)) {
      if (FORBIDDEN_GRADE_OUTPUT_KEYS.includes(key.toLowerCase())) {
        found.add(key);
      }
      visit(nested);
    }
  };
  visit(output);
  return [...found];
}

/**
 * Log/event-safe fact for a grade transition (FR-018, INV-SEC-004/005): ids
 * and states only — never a score, a learner name or free-text reason.
 */
export function gradeTransitionFact(row: GradeVersionRow) {
  return {
    grade_version_id: row.id,
    assessment_id: row.assessment_id,
    version: row.version,
    state: row.state,
  };
}
