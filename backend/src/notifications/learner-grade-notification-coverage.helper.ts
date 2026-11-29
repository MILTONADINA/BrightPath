import type { LegacyGradeKey } from '../academic-publication/learner-grade-publication.helper';
import { PrismaService } from '../prisma/prisma.service';

/**
 * The legacy grades a learner/guardian-directed notification covers. Coverage
 * is the live grade rows themselves, never a legacy release fact
 * (`verified_at`, `is_published`, assessment `released`): publication is
 * decided only by the academic-publication model
 * (assertLearnerGradesPublished).
 */
export function gradeReleaseCoveredGrades(
  prisma: PrismaService,
  tenantId: string,
  assessmentId: string,
): Promise<LegacyGradeKey[]> {
  return prisma.grades.findMany({
    // prisma-scan-allow-unbounded: the complete audience of one assessment;
    // a cap would let an unpublished grade escape the check.
    where: {
      tenant_id: tenantId,
      assessment_id: assessmentId,
      deleted_at: null,
      students: { deleted_at: null },
    },
    select: { assessment_id: true, student_id: true },
  });
}

/** Every live grade of the learner's term: a superset of the report card. */
export function reportCardCoveredGrades(
  prisma: PrismaService,
  tenantId: string,
  studentId: string,
  termId: string,
): Promise<LegacyGradeKey[]> {
  return prisma.grades.findMany({
    // prisma-scan-allow-unbounded: one learner's grades in one term.
    where: {
      tenant_id: tenantId,
      student_id: studentId,
      deleted_at: null,
      assessments: { term_id: termId, deleted_at: null },
    },
    select: { assessment_id: true, student_id: true },
  });
}
