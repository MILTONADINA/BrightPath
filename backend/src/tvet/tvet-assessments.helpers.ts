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
  competentUnits: number;
  notYetCompetent: number;
  notAssessed: number;
}

interface CompetencyLatestResultRow {
  competent: bigint | number | null;
  not_yet: bigint | number | null;
  assessed: bigint | number | null;
}

/**
 * R33: full-set summary aggregate for getStudentCompetencyProgress. The service
 * still returns a bounded per-unit `progress` page, but the SUMMARY figures must
 * cover the WHOLE program: `allUnits` (findMany take:200) previously truncated
 * the denominator (`totalUnits = allUnits.length`) and derived competent /
 * not-yet / not-assessed by iterating that same capped page, biasing
 * progressPercentage for any program with >200 competency units. These are
 * computed DB-side with NO row cap.
 *
 * Per-unit status mirrors the JS exactly: the LATEST assessment (assessment_date
 * DESC) for a unit decides competent vs not_yet_competent; a unit with no
 * assessment is not_assessed. DISTINCT ON (unit_id) selects that latest row over
 * the full set, and the counts partition it the same way the JS filters did
 * (independent COUNT(*) FILTER per bucket, notAssessed = total - assessed).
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
      COUNT(*) FILTER (WHERE latest_result = 'competent') AS competent,
      COUNT(*) FILTER (WHERE latest_result = 'not_yet_competent') AS not_yet,
      COUNT(*) FILTER (WHERE latest_result IN ('competent', 'not_yet_competent')) AS assessed
    FROM (
      SELECT DISTINCT ON (ca.unit_id)
             ca.unit_id, ca.overall_result AS latest_result
      FROM competency_assessments ca
      JOIN competency_units cu ON cu.id = ca.unit_id
      WHERE ca.student_id = ${studentId}::uuid
        AND ca.tenant_id = ${tenantId}::uuid
        AND cu.tenant_id = ${tenantId}::uuid
        ${programFilter}
      ORDER BY ca.unit_id, ca.assessment_date DESC
    ) latest
  `);
  const competentUnits = Number(row?.competent) || 0;
  const notYetCompetent = Number(row?.not_yet) || 0;
  const assessedUnits = Number(row?.assessed) || 0;
  const notAssessed = totalUnits - assessedUnits;
  return { totalUnits, competentUnits, notYetCompetent, notAssessed };
}
