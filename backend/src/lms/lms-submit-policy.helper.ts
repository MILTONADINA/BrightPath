import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { assertLegacySubmitPath } from '../assignments/assignment-model-path-fence.guard';
import { assertStudentEnrolledInAssignmentClass } from '../assignments/assignment-grade-authz';
import { ENROLLED_STATUSES } from '../students/enrollment-status';

/**
 * Submit-time policy for an LMS assignment, shared shape with the sibling
 * /assignments write path (backend/src/assignments/assignment-submit.helper.ts).
 *
 * Why this file exists instead of calling submitStudentAssignment(): that
 * exported helper owns its OWN write (an upsert of submission_text /
 * submission_notes) and has no notion of `file_urls`, which is the whole point
 * of the LMS body (SubmitAssignmentDto.file_urls -> the assignment_submissions
 * JSON column). Routing POST /lms/assignments/:id/submit through it would
 * silently DROP every uploaded file URL, and its module-private
 * resolveStudentAndAssignment (the part that is actually reusable) is not
 * exported. assignment-submit.helper.ts is not ours to edit, so the policy is
 * re-expressed here — but the enrolment rule itself is imported from the one
 * shared source (assertStudentEnrolledInAssignmentClass) rather than copied.
 *
 * The four rules enforced, in the same order as the sibling path:
 *   1. assignment must exist IN TENANT              -> 404
 *   2. assignment must be published                 -> 400
 *   3. student must be enrolled in every rostered audience -> 403
 *   4. late work is refused unless explicitly allowed -> 400
 * and the resulting row status is 'late' (not 'submitted') past due_date, so
 * lms_assignments.late_penalty_percent can actually be applied downstream.
 */

/** Columns the submit policy needs off lms_assignments. */
export interface LmsSubmitAssignment {
  id: string;
  class_id: string | null;
  course_id: string | null;
  course_offering_id: string | null;
  due_date: Date | null;
  is_published: boolean;
  allow_late_submission: boolean | null;
}

export interface LmsSubmitPolicy {
  assignment: LmsSubmitAssignment;
  isLate: boolean;
  /** Value to write to assignment_submissions.status (VarChar(50), no CHECK). */
  status: 'submitted' | 'late';
}

/**
 * Load the in-tenant assignment and assert the caller may submit to it right
 * now. `tenantId` and `studentId` MUST be JWT-derived (the Prisma role bypasses
 * RLS, so the explicit tenant_id below is the only isolation).
 */
export async function assertLmsSubmitAllowed(
  prisma: PrismaService,
  params: {
    assignmentId: string;
    tenantId: string;
    studentId: string;
    now: Date;
  },
): Promise<LmsSubmitPolicy> {
  const { assignmentId, tenantId, studentId, now } = params;

  const assignment = await prisma.lms_assignments.findFirst({
    where: { id: assignmentId, tenant_id: tenantId },
    select: {
      id: true,
      class_id: true,
      course_id: true,
      course_offering_id: true,
      due_date: true,
      is_published: true,
      allow_late_submission: true,
      anchor_kind: true,
    },
  });
  if (!assignment) {
    throw new NotFoundException('Assignment not found');
  }
  // A versioned-model assignment is never served by this legacy mutable-column policy.
  assertLegacySubmitPath(assignment);

  // 2. Draft assignments are not open to students at all.
  if (!assignment.is_published) {
    throw new BadRequestException('This assignment is not open for submission');
  }

  // 3. Roster binding. LMS assignments may target a class, course, offering,
  // both a class and course, or no roster at all. Every present audience is
  // authoritative: absence of class_id must never erase a course audience.
  // Only a record with none of these keys is intentionally institution-wide.
  if (assignment.class_id) {
    await assertStudentEnrolledInAssignmentClass(prisma, {
      tenantId,
      studentId,
      classId: assignment.class_id,
    });
  }
  let courseId = assignment.course_id;
  if (assignment.course_offering_id) {
    const offering = await prisma.course_offerings.findFirst({
      where: {
        id: assignment.course_offering_id,
        tenant_id: tenantId,
      },
      select: { course_id: true },
    });
    if (!offering) {
      throw new ForbiddenException(
        'Assignment course offering cannot be authorized',
      );
    }
    if (courseId && courseId !== offering.course_id) {
      throw new ForbiddenException(
        'Assignment course audience is inconsistent',
      );
    }
    courseId = offering.course_id;
  }
  if (courseId) {
    const enrollment = await prisma.student_course_enrollments.findFirst({
      where: {
        tenant_id: tenantId,
        student_id: studentId,
        course_id: courseId,
        status: { in: ENROLLED_STATUSES },
      },
      select: { id: true },
    });
    if (!enrollment) {
      throw new ForbiddenException(
        'You are not enrolled in this assignment course',
      );
    }
  }

  // 4. due_date is `DateTime? @db.Timestamptz(6)` on lms_assignments, so it is a
  // true instant — a direct Date comparison is correct (no date-only midnight
  // ambiguity). allow_late_submission is nullable; null means "not allowed".
  const isLate = assignment.due_date != null && now > assignment.due_date;
  if (isLate && !assignment.allow_late_submission) {
    throw new BadRequestException('This assignment is past its due date');
  }

  return { assignment, isLate, status: isLate ? 'late' : 'submitted' };
}
