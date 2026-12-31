import { canonicalId } from '../common/validation/canonical-uuid';
import { Prisma } from '@prisma/client';
import { DomainException, ErrorCode } from '../common/errors';
import {
  assignmentMatchesTarget,
  loadEffectiveTeachingAssignments,
  resolveTeachingTarget,
} from '../teacher/teacher-effective-assignment.helper';
import { PrismaService } from '../prisma/prisma.service';
import type { AcademicActor } from './academic-publication-actor.helper';
import { membershipRoster } from '../enrolment-read/membership-roster.helper';
import type { MembershipReader } from '../enrolment-read/membership-store';
import { excludingSuperseded } from '../enrolment-read/superseded.helper';

type Db = Prisma.TransactionClient;

/** Largest cohort this feature reads in one bounded query. */
export const COHORT_READ_CAP = 500;

export interface GradeAssessmentTarget {
  id: string;
  definitionVersion?: number;
  classReferenceId: string;
  subjectId: string;
  maxValue: Prisma.Decimal;
}

/**
 * Feature 02 FR-004 / expand-contract ("copy into versioned tables, switch reads"):
 * a defined assessment (BP-ASSESSMENT-DEFINE-001) IS the gradable target, and its
 * id is the grade_versions.assessment_id. Tenant AND school leaf are predicated.
 */
async function loadDefinitionTarget(
  db: Db,
  actor: AcademicActor,
  assessmentId: string,
): Promise<GradeAssessmentTarget | null> {
  const scope = {
    tenant_id: actor.tenantId,
    organization_id: actor.organizationId,
  };
  const definition = await db.assessment_definitions.findFirst({
    where: { id: assessmentId, ...scope },
    select: { id: true, cohort_id: true, subject_id: true },
  });
  if (!definition) return null;
  const current = await db.assessment_definition_versions.findFirst({
    where: { definition_id: definition.id, ...scope },
    select: { max_score: true, version: true },
    orderBy: { version: 'desc' },
  });
  if (!current) return null;
  return {
    id: definition.id,
    definitionVersion: current.version,
    classReferenceId: definition.cohort_id,
    subjectId: definition.subject_id,
    maxValue: new Prisma.Decimal(current.max_score),
  };
}

/**
 * Load the gradable assessment inside the actor's tenant AND school, or 404.
 * Definitions are read first; legacy `assessments` rows remain gradable until
 * the contract phase of the migration.
 */
export async function loadScopedAssessment(
  db: Db,
  actor: AcademicActor,
  assessmentId: string,
): Promise<GradeAssessmentTarget> {
  const defined = await loadDefinitionTarget(db, actor, assessmentId);
  if (defined) return defined;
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

export function rosterWhere(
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

/**
 * FR-016: the members placed in the assessment's section or class, and the
 * legacy learner-years the membership store owns.
 */
export function membershipGradeRoster(
  db: MembershipReader,
  actor: AcademicActor,
  assessment: GradeAssessmentTarget,
  learnerIds?: readonly string[],
) {
  return membershipRoster(
    db,
    {
      tenantId: actor.tenantId,
      organizationId: actor.organizationId,
      ...(learnerIds ? { learnerIds } : {}),
    },
    (m) =>
      m.classSectionId === canonicalId(assessment.classReferenceId) ||
      m.classId === canonicalId(assessment.classReferenceId),
  );
}

/** Refuse a learner who is not on the assessment's current roster. */
export async function assertLearnerOnRoster(
  db: Db,
  actor: AcademicActor,
  assessment: GradeAssessmentTarget,
  learnerId: string,
): Promise<void> {
  const members = await membershipGradeRoster(db, actor, assessment, [
    learnerId,
  ]);
  if (members.placed.length > 0) return;
  const enrolment = await db.student_enrollments.findFirst({
    where: excludingSuperseded(
      { ...rosterWhere(actor, assessment), student_id: learnerId },
      members.superseded,
    ),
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
  const members = await membershipGradeRoster(db, actor, assessment);
  const rows = await db.student_enrollments.findMany({
    where: excludingSuperseded(
      rosterWhere(actor, assessment),
      members.superseded,
    ),
    select: { student_id: true },
    distinct: ['student_id'],
    orderBy: { student_id: 'asc' },
    take: COHORT_READ_CAP + 1,
  });
  const legacy = rows.map((row) => row.student_id);
  const ids = members.placed.length
    ? [
        ...new Set([...legacy, ...members.placed.map((m) => m.learnerId)]),
      ].sort()
    : legacy;
  if (ids.length > COHORT_READ_CAP) {
    throw new DomainException(
      ErrorCode.GRADE_SUBMISSION_INCOMPLETE,
      'The cohort exceeds the supported size; completeness cannot be proved',
    );
  }
  return ids;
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
