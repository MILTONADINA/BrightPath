import { Prisma } from '@prisma/client';
import { DomainException, ErrorCode } from '../common/errors';
import {
  assignmentMatchesTarget,
  loadEffectiveTeachingAssignments,
  resolveTeachingTarget,
} from '../teacher/teacher-effective-assignment.helper';
import { PrismaService } from '../prisma/prisma.service';
import type { AcademicActor } from './academic-publication-actor.helper';

type Db = Prisma.TransactionClient;

/** Largest cohort this feature reads in one bounded query. */
export const COHORT_READ_CAP = 500;

export interface GradeAssessmentTarget {
  id: string;
  classReferenceId: string;
  subjectId: string;
  maxValue: Prisma.Decimal;
}

/** Load an assessment inside the actor's tenant AND school, or 404. */
export async function loadScopedAssessment(
  db: Db,
  actor: AcademicActor,
  assessmentId: string,
): Promise<GradeAssessmentTarget> {
  const row = await db.assessments.findFirst({
    where: {
      id: assessmentId,
      tenant_id: actor.tenantId,
      organization_id: actor.organizationId,
      deleted_at: null,
    },
    select: {
      id: true,
      class_section_id: true,
      subject_id: true,
      max_marks_exact: true,
    },
  });
  if (!row || !row.class_section_id || !row.subject_id) {
    throw new DomainException(
      ErrorCode.GRADE_ASSESSMENT_NOT_FOUND,
      'Assessment not found',
    );
  }
  return {
    id: row.id,
    classReferenceId: row.class_section_id,
    subjectId: row.subject_id,
    maxValue: row.max_marks_exact,
  };
}

function rosterWhere(
  actor: AcademicActor,
  assessment: GradeAssessmentTarget,
): Prisma.student_enrollmentsWhereInput {
  return {
    tenant_id: actor.tenantId,
    deleted_at: null,
    status: 'enrolled',
    OR: [
      { class_section_id: assessment.classReferenceId },
      { class_sections: { class_id: assessment.classReferenceId } },
    ],
    students: {
      tenant_id: actor.tenantId,
      organization_id: actor.organizationId,
      deleted_at: null,
    },
  };
}

/** Refuse a learner who is not on the assessment's current roster. */
export async function assertLearnerOnRoster(
  db: Db,
  actor: AcademicActor,
  assessment: GradeAssessmentTarget,
  learnerId: string,
): Promise<void> {
  const enrolment = await db.student_enrollments.findFirst({
    where: { ...rosterWhere(actor, assessment), student_id: learnerId },
    select: { id: true },
  });
  if (!enrolment) {
    throw new DomainException(
      ErrorCode.GRADE_LEARNER_NOT_ON_ROSTER,
      'The learner is not on this assessment roster',
    );
  }
}

/** The current roster learner ids, bounded; an oversized cohort is refused. */
export async function loadRosterLearnerIds(
  db: Db,
  actor: AcademicActor,
  assessment: GradeAssessmentTarget,
): Promise<string[]> {
  const rows = await db.student_enrollments.findMany({
    where: rosterWhere(actor, assessment),
    select: { student_id: true },
    distinct: ['student_id'],
    orderBy: { student_id: 'asc' },
    take: COHORT_READ_CAP + 1,
  });
  if (rows.length > COHORT_READ_CAP) {
    throw new DomainException(
      ErrorCode.GRADE_SUBMISSION_INCOMPLETE,
      'The cohort exceeds the supported size; completeness cannot be proved',
    );
  }
  return rows.map((row) => row.student_id);
}

/**
 * The actor must hold a LIVE teaching assignment for the assessment's class and
 * subject (BP-BLUEPRINT-0178-R02: an expired assignment denies even with the
 * same role and tenant). Role labels alone never suffice.
 */
export async function assertLiveAssignment(
  prisma: PrismaService,
  actor: AcademicActor,
  assessment: GradeAssessmentTarget,
): Promise<void> {
  const target = await resolveTeachingTarget(
    prisma,
    actor.tenantId,
    assessment.classReferenceId,
  );
  if (target.organizationId !== actor.organizationId) {
    throw new DomainException(
      ErrorCode.GRADE_ASSIGNMENT_REQUIRED,
      'You have no current assignment for this class and subject',
    );
  }
  const assignments = await loadEffectiveTeachingAssignments(
    prisma,
    actor.tenantId,
    actor.actorId,
    { tenantWide: false, organizationIds: [actor.organizationId] },
  );
  const live = assignments.some((assignment) =>
    assignmentMatchesTarget(assignment, target, assessment.subjectId),
  );
  if (!live) {
    throw new DomainException(
      ErrorCode.GRADE_ASSIGNMENT_REQUIRED,
      'You have no current assignment for this class and subject',
    );
  }
}
