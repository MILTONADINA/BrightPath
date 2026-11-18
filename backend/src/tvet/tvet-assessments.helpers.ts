import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { toDateOnly } from '../counseling/counseling.helpers';
import { STUDENT_IDENTITY_SELECT } from '../institution/services/student-identity-select';

/**
 * Shared read shape for competency_assessments: keeps the competency_units
 * relation but clamps the students relation to STUDENT_IDENTITY_SELECT so the
 * full students row (national_id / date_of_birth / guardian_* / address) never
 * serializes to TEACHER/STUDENT/PARENT/HOD. Used by both the create/find paths
 * and this idempotency return so the short-circuit shape matches the create.
 */
export const COMPETENCY_ASSESSMENT_INCLUDE = {
  competency_units: true,
  students: { select: STUDENT_IDENTITY_SELECT },
} satisfies Prisma.competency_assessmentsInclude;

/**
 * R78-style idempotency for createCompetencyAssessment: competency_assessments
 * has no @@unique, so a double-submit of a graded result inflates the attempt
 * count / progress percentage. Returns a matching row on the natural key, or
 * null. Normalises the @db.Date (mirroring the create's coercion) and the
 * defaulted attempt_number so the key matches what the create persists. The
 * same include as the create is requested so the short-circuit return shape
 * matches the create's response.
 */
export function findDuplicateCompetencyAssessment(
  prisma: Pick<PrismaService, 'competency_assessments'>,
  data: Prisma.competency_assessmentsUncheckedCreateInput,
) {
  const assessmentDate =
    typeof data.assessment_date === 'string'
      ? toDateOnly(data.assessment_date)
      : (data.assessment_date ?? null);
  return prisma.competency_assessments.findFirst({
    where: {
      tenant_id: data.tenant_id,
      student_id: data.student_id,
      unit_id: data.unit_id,
      enrollment_id: data.enrollment_id,
      assessment_date: assessmentDate,
      attempt_number: data.attempt_number ?? 1,
    },
    include: COMPETENCY_ASSESSMENT_INCLUDE,
  });
}

export interface CompetencyProgressCounts {
  totalUnits: number;
  /** Units whose latest assessment carries an `awarded` decision of its bound rule. */
  competentUnits: number;
  /** Units whose latest assessment carries a `not_awarded` decision of its bound rule. */
  notYetCompetent: number;
  /** Assessed units with no bound certification decision (or evidence_missing). */
  uncertifiedUnits: number;
  notAssessed: number;
}

interface CompetencyLatestResultRow {
  awarded: bigint | number | null;
  not_awarded: bigint | number | null;
  assessed: bigint | number | null;
}

/**
 * R33: full-set summary aggregate for getStudentCompetencyProgress. The service
 * still returns a bounded per-unit `progress` page, but the SUMMARY figures
 * cover the WHOLE program DB-side with NO row cap (a findMany take:200 once
 * truncated the denominator).
 *
 * Feature 62 FR-007 (BP-BLUEPRINT-0499-001): a certification claim comes ONLY
 * from the decision of the exact certification rule version the latest
 * assessment is bound to (regulator authority + vocabulary + composition, all
 * data). The legacy `overall_result = 'competent'` label - computed in code as
 * "theory and practical both competent" - is never counted. The bound rule is
 * re-joined on tenant, leaf and the unit's own programme, so a dangling or
 * foreign binding counts as uncertified. An assessment with no bound rule
 * version yields no certification claim (deny by default, no fallback).
 *
 * The latest assessment per unit is chosen with the same ordering the per-unit
 * loader uses (assessment_date, created_at, id - all DESC).
 */
export async function queryCompetencyProgressCounts(
  prisma: PrismaService,
  tenantId: string,
  studentId: string,
  programId?: string,
): Promise<CompetencyProgressCounts> {
  const totalUnits = await prisma.competency_units.count({
    where: {
      tenant_id: tenantId,
      ...(programId && { program_id: programId }),
    },
  });
  const programFilter = programId
    ? Prisma.sql`AND cu.program_id = ${programId}::uuid`
    : Prisma.empty;
  const [row] = await prisma.$queryRaw<CompetencyLatestResultRow[]>(Prisma.sql`
    SELECT
      COUNT(*) FILTER (
        WHERE latest.rule_id IS NOT NULL AND latest.outcome = 'awarded'
      ) AS awarded,
      COUNT(*) FILTER (
        WHERE latest.rule_id IS NOT NULL AND latest.outcome = 'not_awarded'
      ) AS not_awarded,
      -- Feature-91 FR-001/FR-002: without a bound rule version a legacy row
      -- counts as assessed only when it carries BOTH recorded components; a
      -- row with none (unassessed) or one (pending) is never an assessment,
      -- whatever its stored legacy result column says (feature-62 FR-007: the
      -- stored result is never read as a claim).
      COUNT(*) FILTER (
        WHERE latest.rule_id IS NOT NULL
           OR (COALESCE(latest.theory, '') <> ''
               AND COALESCE(latest.practical, '') <> '')
      ) AS assessed
    FROM (
      SELECT DISTINCT ON (ca.unit_id)
             ca.unit_id,
             ca.certification_outcome AS outcome,
             ca.theory_result AS theory,
             ca.practical_result AS practical,
             crv.id AS rule_id
      FROM competency_assessments ca
      JOIN competency_units cu
        ON cu.id = ca.unit_id
       AND cu.tenant_id = ${tenantId}::uuid
      LEFT JOIN certification_rule_versions crv
        ON crv.id = ca.certification_rule_version_id
       AND crv.tenant_id = ${tenantId}::uuid
       AND crv.organization_id = ca.certification_organization_id
       AND crv.programme_id = cu.program_id
      WHERE ca.student_id = ${studentId}::uuid
        AND ca.tenant_id = ${tenantId}::uuid
        ${programFilter}
      ORDER BY ca.unit_id, ca.assessment_date DESC, ca.created_at DESC, ca.id DESC
    ) latest
  `);
  const competentUnits = Number(row?.awarded) || 0;
  const notYetCompetent = Number(row?.not_awarded) || 0;
  const assessedUnits = Number(row?.assessed) || 0;
  const uncertifiedUnits = assessedUnits - competentUnits - notYetCompetent;
  const notAssessed = totalUnits - assessedUnits;
  return {
    totalUnits,
    competentUnits,
    notYetCompetent,
    uncertifiedUnits,
    notAssessed,
  };
}
