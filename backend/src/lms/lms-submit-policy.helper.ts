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
 * Legacy submit-time policy for an LMS assignment. POST /lms/assignments/:id/submit is now
 * feature 65's LmsAttemptSubmitService (DC-1), so no route calls this file today; it is kept
 * for the legacy audience rules until the contract step removes the legacy path:
 *
 *   - assertLmsSubmitAllowed: the legacy audience read checks (tenant 404, published 400,
 *     class/course/offering roster 403); a versioned-model assignment is refused (feature 65
 *     fence). Late work is never refused (FR-012).
 *   - legacyLatenessProjection: maps a journey lateness classification onto the legacy status
 *     column and a typed review outcome. The late/missing treatment is the explicit value
 *     'none'; no code path reads late_penalty_percent to change a mark.
 */

/** LB-07-VALUES: late/missing treatment until a school signs an assessment policy. */
export const LMS_LATE_TREATMENT = 'none' as const;

export type LmsLegacyReview = 'NONE' | 'REVIEW_REQUIRED';

export interface LmsLegacyLatenessProjection {
  /** Value dual-written to assignment_submissions.status for read compatibility only. */
  status: 'submitted' | 'late';
  /** Late or indeterminate work routes to a typed human review; never to a penalty. */
  review: LmsLegacyReview;
  lateTreatment: typeof LMS_LATE_TREATMENT;
}

/**
 * Pure projection of a lateness fact (`ON_TIME`, `LATE`, `WITHIN_EXTENSION`,
 * `REVIEW_REQUIRED`, or null when no fact exists yet). No approved assessment policy exists
 * (resolveEffectiveAssessmentPolicy answers null), so late and indeterminate work both answer
 * REVIEW_REQUIRED and the treatment stays 'none'.
 */
export function legacyLatenessProjection(
  classification: string | null,
): LmsLegacyLatenessProjection {
  const late =
    classification === 'LATE' || classification === 'REVIEW_REQUIRED';
  return {
    status: late ? 'late' : 'submitted',
    review: late ? 'REVIEW_REQUIRED' : 'NONE',
    lateTreatment: LMS_LATE_TREATMENT,
  };
}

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

export interface LmsSubmitPolicy extends LmsLegacyLatenessProjection {
  assignment: LmsSubmitAssignment;
  isLate: boolean;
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
  // true instant. Late work is recorded as a fact and routed to review; it is never
  // refused, whatever allow_late_submission says (FR-012, LB-07-VALUES 'none').
  const isLate = assignment.due_date != null && now > assignment.due_date;
  return {
    assignment,
    isLate,
    ...legacyLatenessProjection(isLate ? 'LATE' : 'ON_TIME'),
  };
}
