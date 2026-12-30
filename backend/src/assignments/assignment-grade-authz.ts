import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ENROLLED_STATUSES } from '../students/enrollment-status';
import { assertHodOwnsSubject } from '../grades/hod-department-guard';
import {
  ASSIGNMENT_STAFF_CAPABILITY_ROLES,
  resolveAssignmentEffectiveRoles,
} from './assignment-organization-scope.helper';
import { liveAssignmentOnly } from '../teacher/teaching-assignee.helper';

/**
 * Shared object-level authorization for grading an assignment submission.
 *
 * Both AssignmentSubmissionsService (score/feedback writes) and
 * RubricsScoringService (per-criterion rubric writes) grade the SAME
 * assignment_submissions rows. The Prisma DB role bypasses RLS, so tenant
 * scoping is done in code AND a non-privileged teacher must additionally own
 * the parent assignment (created_by) or teach its (class, subject) pair. This
 * rule lives in ONE place so the two grading paths can never drift apart.
 */

// Roles that may grade/score ANY submission in the tenant. A plain teacher is
// bound to the assignments they created OR the class+subject they teach.
export const PRIVILEGED_GRADER_ROLES = [
  'admin',
  'school_admin',
  'principal',
  'deputy_principal',
  'owner',
  'org_admin',
  'platform_admin',
  'exam_officer',
];

export function isPrivilegedGrader(roles?: string[]): boolean {
  return (roles ?? []).some((r) => PRIVILEGED_GRADER_ROLES.includes(r));
}

/** Parent-assignment ownership fields needed to authorize a grader. */
export interface GradeableAssignment {
  created_by: string | null;
  class_id: string | null;
  subject_id: string | null;
}

/**
 * Throw ForbiddenException unless the caller may grade work for `assignment`.
 *
 * Privileged roles bypass. A non-privileged teacher must own the assignment
 * (created_by === userId) OR teach its (class, subject) pair. tenantId always
 * comes from the JWT-derived tenant, never the client.
 */
export async function assertCanGradeAssignment(
  prisma: PrismaService,
  params: {
    tenantId: string;
    assignment: GradeableAssignment;
    userId?: string;
    roles?: string[];
  },
): Promise<void> {
  const { tenantId, assignment, userId, roles } = params;
  if (!userId) {
    throw new ForbiddenException('Missing caller identity');
  }
  const effectiveRoles = await resolveAssignmentEffectiveRoles(
    prisma,
    tenantId,
    assignment.class_id,
    userId,
    roles ?? [],
    ASSIGNMENT_STAFF_CAPABILITY_ROLES,
  );
  if (isPrivilegedGrader(effectiveRoles)) {
    return;
  }

  const isTeacher =
    effectiveRoles.includes('teacher') ||
    effectiveRoles.includes('class_teacher');
  const ownsAssignment = isTeacher && assignment.created_by === userId;
  let teaches = false;
  if (
    isTeacher &&
    !ownsAssignment &&
    assignment.class_id &&
    assignment.subject_id
  ) {
    // lms_assignments.class_id -> classes.id (the parent class), while
    // class_subjects binds a TEACHER to a (class_section, subject). Resolve the
    // teaching assignment via any section of this class + the subject.
    const assigned = await prisma.class_subjects.findFirst({
      where: {
        tenant_id: tenantId,
        subject_id: assignment.subject_id,
        teacher_id: userId,
        ...(await liveAssignmentOnly(prisma, tenantId, userId)),
        class_sections: { class_id: assignment.class_id },
      },
      select: { id: true },
    });
    teaches = !!assigned;
  }

  // A caller who is also a legitimate teacher keeps that relationship path;
  // the HOD title must not make a valid own/teach grant stricter. Otherwise an
  // HOD is bound to their canonical subject→department headship.
  if (ownsAssignment || teaches) return;
  if (effectiveRoles.includes('hod') || effectiveRoles.includes('hod_tvet')) {
    await assertHodOwnsSubject(prisma, {
      tenantId,
      userId,
      subjectId: assignment.subject_id,
      roles: effectiveRoles,
    });
    return;
  }

  throw new ForbiddenException(
    'You can only grade submissions for assignments you own, teach, or head',
  );
}

/**
 * Throw ForbiddenException unless the student is enrolled in the assignment's
 * class. lms_assignments.class_id -> classes.id, while student_enrollments bind
 * a student to a class_section (a section of that class). A student may only
 * submit to an assignment for a class they are actively enrolled in; the Prisma
 * DB role bypasses RLS so this is enforced in code. tenantId comes from the JWT.
 */
export async function assertStudentEnrolledInAssignmentClass(
  prisma: PrismaService,
  params: { tenantId: string; studentId: string; classId: string | null },
): Promise<void> {
  const { tenantId, studentId, classId } = params;
  // An assignment with no class cannot scope enrollment — refuse rather than
  // silently let any student in the tenant submit.
  if (!classId) {
    throw new ForbiddenException(
      'This assignment is not bound to a class you can submit to',
    );
  }
  const enrolled = await prisma.student_enrollments.findFirst({
    where: {
      tenant_id: tenantId,
      student_id: studentId,
      // Match both canonical 'enrolled' and legacy 'active' (ENROLLED_STATUSES)
      // so pre-migration PROD rows written by the students module still submit.
      status: { in: ENROLLED_STATUSES },
      deleted_at: null,
      class_sections: { class_id: classId },
    },
    select: { id: true },
  });
  if (!enrolled) {
    throw new ForbiddenException(
      'You are not enrolled in the class for this assignment',
    );
  }
}

/**
 * 404 unless the submission is in `tenantId`, then assert the caller may grade
 * its parent assignment (own/teach; privileged roles bypass). One-call entry
 * point for the rubric-scoring WRITE path so the RLS-bypassing Prisma role can
 * never reach a submission the teacher does not own or teach.
 */
export async function assertSubmissionGradable(
  prisma: PrismaService,
  params: {
    submissionId: string;
    tenantId: string;
    userId?: string;
    roles?: string[];
  },
): Promise<void> {
  const { submissionId, tenantId, userId, roles } = params;
  const submission = await prisma.assignment_submissions.findFirst({
    where: { id: submissionId, tenant_id: tenantId },
    include: {
      lms_assignments: {
        select: { created_by: true, class_id: true, subject_id: true },
      },
    },
  });
  if (!submission?.lms_assignments) {
    throw new NotFoundException('Submission not found');
  }
  await assertCanGradeAssignment(prisma, {
    tenantId,
    assignment: submission.lms_assignments,
    userId,
    roles,
  });
}
