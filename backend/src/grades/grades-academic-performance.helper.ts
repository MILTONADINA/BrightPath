import { PrismaService } from '../prisma/prisma.service';
import {
  round2,
  type AcademicPerformanceResult,
} from './grades-academic.helper';
import { calculateLetterGrade, loadGradeRanges } from './grades-scale.helper';
import {
  currentStudentGradeWhere,
  learnerGradeVisibilityWhere,
} from './grades-learner-visibility.helper';
import { resolveProfileTenantId } from './grades-current-student.helper';
import {
  resolveSchoolPassMark,
  type SchoolPassMark,
} from '../assessments/assessment-pass-threshold.helper';
import { gradeStaffSchoolWhere } from './grades-read-authorization.helper';

/**
 * Per-term subject performance summary. Staff reads carry the caller's school
 * predicate on every grade query (INV-TENANCY-013).
 *
 * FR-001 / US-01.1: no class rank or position is computed or returned. A
 * ranking needs its own separate accepted operation, and none is accepted, so
 * this legacy read denies it by default.
 */
export async function subjectPerformance(
  prisma: PrismaService,
  userId: string,
  studentId: string,
  termId?: string,
  learnerOnly = false,
): Promise<AcademicPerformanceResult> {
  const empty: AcademicPerformanceResult = {
    average: 0,
    averageGrade: '-',
    totalSubjects: 0,
    passedSubjects: 0,
  };
  const tenantId = await resolveProfileTenantId(prisma, userId);
  if (!tenantId) return empty;
  const schoolWhere = learnerOnly
    ? {}
    : await gradeStaffSchoolWhere(prisma, tenantId, userId);
  const where = {
    deleted_at: null,
    tenant_id: tenantId,
    student_id: studentId,
    ...schoolWhere,
    ...learnerGradeVisibilityWhere(learnerOnly),
    ...(termId ? { term_id: termId } : {}),
  };
  // Per-subject average over the FULL set (no take cap) → exact distinct
  // subject + pass counts even past the old 1000-row page.
  const bySubject = await prisma.grades.groupBy({
    by: ['subject_id'],
    where,
    _avg: { percentage: true },
  });
  if (!bySubject.length) return empty;
  const agg = await prisma.grades.aggregate({
    where,
    _avg: { percentage: true },
  });
  const average = round2(Number(agg._avg.percentage ?? 0) || 0);
  // The pass mark of THIS learner's school (default+active grading system),
  // never a private 50 and never a sibling school's (ADR-006, one school per
  // leaf): with none configured, or the learner not found in the tenant, no
  // passed-subject count is claimed.
  const learner = await prisma.students.findFirst({
    where: { id: studentId, tenant_id: tenantId },
    select: { organization_id: true },
  });
  const passMark: SchoolPassMark = learner
    ? await resolveSchoolPassMark(prisma, tenantId, learner.organization_id)
    : { configured: false };
  const passedSubjects = passMark.configured
    ? bySubject.filter(
        (s) => (Number(s._avg.percentage ?? 0) || 0) >= passMark.percent,
      ).length
    : null;
  // The learner's own school scale (ADR-006 / CTO-GRADE-SCALE-SCOPE-001); a
  // learner not found here has no school, so only tenant-wide systems apply.
  const ranges = await loadGradeRanges(
    prisma,
    tenantId,
    learner?.organization_id ?? null,
  );
  // Distinct class sections for this student over the FULL set → peer cohort.
  const sections = await prisma.grades.groupBy({
    by: ['class_section_id'],
    where,
  });
  const classSectionIds = sections.map((s) => s.class_section_id);
  const peers = await prisma.grades.groupBy({
    by: ['student_id'],
    where: {
      deleted_at: null,
      tenant_id: tenantId,
      class_section_id: { in: classSectionIds },
      ...schoolWhere,
      ...learnerGradeVisibilityWhere(learnerOnly),
      ...currentStudentGradeWhere(),
      ...(termId ? { term_id: termId } : {}),
    },
    _avg: { percentage: true },
  });
  const peerAvgs = peers.map((p) => Number(p._avg.percentage ?? 0));
  const classAverage = peerAvgs.length
    ? round2(peerAvgs.reduce((s, x) => s + x, 0) / peerAvgs.length)
    : undefined;
  return {
    average,
    averageGrade: calculateLetterGrade(average, ranges),
    totalSubjects: bySubject.length,
    passedSubjects,
    passMarkConfigured: passMark.configured,
    classAverage,
  };
}
