import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateSubmissionDto } from './dto/create-submission.dto';
import { SaveDraftDto } from './dto/save-draft.dto';
import { assertStudentEnrolledInAssignmentClass } from './assignment-grade-authz';

/**
 * A GRADED submission is final — block any edit (submit or draft-save) that
 * would silently discard the grade by overwriting the row. Returns the existing
 * status so a 'returned' (sent-back-for-resubmission) row can clear its stale
 * grade on the way back to 'submitted'.
 */
async function loadEditableStatus(
  prisma: PrismaService,
  assignmentId: string,
  studentId: string,
): Promise<string | undefined> {
  const existing = await prisma.assignment_submissions.findUnique({
    where: {
      assignment_id_student_id: {
        assignment_id: assignmentId,
        student_id: studentId,
      },
    },
    select: { status: true },
  });
  if (existing?.status === 'graded') {
    throw new ConflictException(
      'This submission has already been graded and can no longer be edited',
    );
  }
  return existing?.status;
}

/**
 * Resolve the JWT-bound student + the in-tenant published assignment, asserting
 * the student is enrolled in the assignment's class. tenant_id + the acting
 * student are derived from the JWT (tenantId from req.user.tenant_id; the
 * student row via profile_id === req.user.sub), NEVER from the client body. The
 * RLS-bypassing Prisma role makes these in-code checks mandatory. Shared by both
 * the submit and draft write paths so they can never drift on who may write.
 */
async function resolveStudentAndAssignment(
  prisma: PrismaService,
  params: { assignmentId: string; tenantId: string; userId?: string },
) {
  const { assignmentId, tenantId, userId } = params;
  if (!userId) {
    throw new ForbiddenException('No authenticated student');
  }

  const student = await prisma.students.findFirst({
    where: { profile_id: userId, tenant_id: tenantId, deleted_at: null },
    select: { id: true },
  });
  if (!student) {
    throw new ForbiddenException('Only an enrolled student may submit');
  }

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
  if (!assignment.is_published) {
    throw new BadRequestException('This assignment is not open for submission');
  }

  await assertStudentEnrolledInAssignmentClass(prisma, {
    tenantId,
    studentId: student.id,
    classId: assignment.class_id,
  });

  return { studentId: student.id, assignment };
}

/**
 * Student-submit write path for assignment_submissions, extracted from
 * AssignmentSubmissionsService to keep that service under its line limit.
 *
 * The assignment must exist in-tenant and be published, and the student must be
 * enrolled in its class (all enforced by resolveStudentAndAssignment). Late
 * submissions are flagged 'late' vs 'submitted' against due_date and rejected
 * once the window has passed unless the assignment allows late work. The write
 * UPSERTs on the (assignment_id, student_id) natural key, so a double-submit
 * updates the existing row instead of duplicating it (idempotent).
 */
export async function submitStudentAssignment(
  prisma: PrismaService,
  params: {
    assignmentId: string;
    tenantId: string;
    dto: CreateSubmissionDto;
    userId?: string;
  },
) {
  const { assignmentId, tenantId, dto, userId } = params;
  const { studentId, assignment } = await resolveStudentAndAssignment(prisma, {
    assignmentId,
    tenantId,
    userId,
  });

  const now = new Date();
  const isLate = assignment.due_date != null && now > assignment.due_date;
  if (isLate && !assignment.allow_late_submission) {
    throw new BadRequestException('This assignment is past its due date');
  }

  // Grade-integrity lock: a graded row can't be edited; a returned row clears
  // its stale grade as it goes back to submitted for re-grading.
  const prevStatus = await loadEditableStatus(prisma, assignmentId, studentId);
  const clearGrade =
    prevStatus === 'returned'
      ? { score: null, feedback: null, graded_by: null, graded_at: null }
      : {};
  const data = {
    submission_text: dto.text_content ?? null,
    // Grader-facing note the student types; persisted so listForAssignment shows it.
    submission_notes: dto.submission_notes ?? null,
    status: isLate ? 'late' : 'submitted',
    submitted_at: now,
    updated_at: now,
    ...clearGrade,
  };
  // Idempotent: upsert on the (assignment_id, student_id) unique key so a
  // repeated submit updates the row in place rather than 409-ing or duping.
  return prisma.assignment_submissions.upsert({
    where: {
      assignment_id_student_id: {
        assignment_id: assignmentId,
        student_id: studentId,
      },
    },
    create: {
      tenant_id: tenantId,
      assignment_id: assignmentId,
      student_id: studentId,
      ...data,
    },
    update: data,
  });
}

/**
 * Student-draft write path for assignment_submissions — saves in-progress work
 * with status 'draft' (NOT 'submitted'), so the submit endpoint still owns the
 * flip to 'submitted'. Same JWT-derived student + tenant + enrolled/published
 * checks as submit (via resolveStudentAndAssignment). No due-date gate: a
 * student may keep editing a draft past due until they actually submit. The
 * write UPSERTs on (assignment_id, student_id), so re-saving the draft updates
 * the existing row instead of duplicating it (idempotent).
 */
export async function saveStudentAssignmentDraft(
  prisma: PrismaService,
  params: {
    assignmentId: string;
    tenantId: string;
    dto: SaveDraftDto;
    userId?: string;
  },
) {
  const { assignmentId, tenantId, dto, userId } = params;
  const { studentId } = await resolveStudentAndAssignment(prisma, {
    assignmentId,
    tenantId,
    userId,
  });

  // Grade-integrity lock: never let a draft-save revert a graded submission.
  await loadEditableStatus(prisma, assignmentId, studentId);
  const data = {
    submission_text: dto.text_content ?? null,
    submission_notes: dto.submission_notes ?? null,
    status: 'draft',
    updated_at: new Date(),
  };
  return prisma.assignment_submissions.upsert({
    where: {
      assignment_id_student_id: {
        assignment_id: assignmentId,
        student_id: studentId,
      },
    },
    create: {
      tenant_id: tenantId,
      assignment_id: assignmentId,
      student_id: studentId,
      ...data,
    },
    update: data,
  });
}
