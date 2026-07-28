import { BadRequestException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { assertStudentEnrolledInAssignmentClass } from '../assignments/assignment-grade-authz';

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
 *   3. student must be enrolled in its class        -> 403
 *   4. late work is refused unless explicitly allowed -> 400
 * and the resulting row status is 'late' (not 'submitted') past due_date, so
 * lms_assignments.late_penalty_percent can actually be applied downstream.
 */

/** Columns the submit policy needs off lms_assignments. */
export interface LmsSubmitAssignment {
  id: string;
  class_id: string | null;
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
      due_date: true,
      is_published: true,
      allow_late_submission: true,
    },
  });
  if (!assignment) {
    throw new NotFoundException('Assignment not found');
  }

  // 2. Draft assignments are not open to students at all.
  if (!assignment.is_published) {
    throw new BadRequestException('This assignment is not open for submission');
  }

  // 3. Roster binding: without this any student in the tenant could insert a
  // submission row against any assignment id and pollute another class's roster.
  //
  // Only when the assignment IS class-bound. The two submit paths differ here
  // by DTO contract, not by oversight:
  //   /assignments  -> create-assignment.dto.ts:55  `class_section_id!: string`
  //                    (@IsUUID, no @IsOptional) — never null, so the shared
  //                    helper's `if (!classId) throw Forbidden` is defensive
  //                    dead code on that path.
  //   /lms          -> create-lms-assignment.dto.ts:40-42 `@IsOptional()
  //                    class_id?: string` — a class-less, school-wide LMS
  //                    assignment is a SUPPORTED configuration.
  // Applying the shared refusal unconditionally would have made every
  // published class-less LMS assignment permanently unsubmittable by everyone
  // (hard 403) — trading a security hole for a broken feature. With no class
  // there is no roster to bind to, so the check does not apply; the publish
  // gate and late policy below still do.
  if (assignment.class_id) {
    await assertStudentEnrolledInAssignmentClass(prisma, {
      tenantId,
      studentId,
      classId: assignment.class_id,
    });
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
