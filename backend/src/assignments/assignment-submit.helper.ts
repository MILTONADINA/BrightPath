import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { assertLegacySubmitPath } from './assignment-model-path-fence.guard';
import { CreateSubmissionDto } from './dto/create-submission.dto';
import { SaveDraftDto } from './dto/save-draft.dto';
import { assertStudentEnrolledInAssignmentClass } from './assignment-grade-authz';
import { atTimestampVersion } from '../common/timestamp-version';

/**
 * A GRADED submission is final — block any edit (submit or draft-save) that
 * would silently discard the grade by overwriting the row. Returns the existing
 * status so a 'returned' (sent-back-for-resubmission) row can clear its stale
 * grade on the way back to 'submitted'.
 */
async function loadEditableSubmission(
  prisma: PrismaService,
  tenantId: string,
  assignmentId: string,
  studentId: string,
): Promise<{
  id: string;
  status: string;
  updated_at: Date;
  graded_at: Date | null;
} | null> {
  const existing = await prisma.assignment_submissions.findUnique({
    where: {
      assignment_id_student_id: {
        assignment_id: assignmentId,
        student_id: studentId,
      },
      tenant_id: tenantId,
    },
    select: { id: true, status: true, updated_at: true, graded_at: true },
  });
  if (existing?.status === 'graded') {
    throw new ConflictException(
      'This submission has already been graded and can no longer be edited',
    );
  }
  return existing;
}

async function persistStudentSubmission(
  prisma: PrismaService,
  params: {
    assignmentId: string;
    studentId: string;
    tenantId: string;
    existing: Awaited<ReturnType<typeof loadEditableSubmission>>;
    data: Record<string, unknown>;
  },
): Promise<unknown> {
  const { assignmentId, studentId, tenantId, data } = params;
  let existing = params.existing;
  if (!existing) {
    try {
      return await prisma.assignment_submissions.create({
        data: {
          tenant_id: tenantId,
          assignment_id: assignmentId,
          student_id: studentId,
          ...data,
        } as never,
      });
    } catch (error) {
      if ((error as { code?: string })?.code !== 'P2002') throw error;
      existing = await loadEditableSubmission(
        prisma,
        tenantId,
        assignmentId,
        studentId,
      );
      if (!existing) throw error;
    }
  }

  const changed = await prisma.assignment_submissions.updateMany({
    where: {
      id: existing.id,
      tenant_id: tenantId,
      status: existing.status,
      updated_at: atTimestampVersion(existing.updated_at),
      graded_at: existing.graded_at,
    },
    data: data as never,
  });
  if (changed.count !== 1) {
    throw new ConflictException(
      'This submission changed while it was being edited; reload and try again',
    );
  }
  const saved = await prisma.assignment_submissions.findUnique({
    where: { id: existing.id, tenant_id: tenantId },
  });
  if (!saved) throw new ConflictException('Submission no longer exists');
  return saved;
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
      anchor_kind: true,
    },
  });
  if (!assignment) {
    throw new NotFoundException('Assignment not found');
  }
  assertLegacySubmitPath(assignment);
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
 * submissions are flagged 'late' vs 'submitted' against due_date and never
 * refused (feature 64 FR-012). The write
 * Creates on the natural key or compare-and-sets the sampled row, so a replay
 * remains idempotent without allowing a concurrent grade to be overwritten.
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
  // Feature 64 FR-012 / LB-07-VALUES: late work is never refused or penalised. It is
  // recorded as the fact 'late'; allow_late_submission is not read (feature 65 rule).
  const isLate = assignment.due_date != null && now > assignment.due_date;

  // Grade-integrity lock: a graded row can't be edited; a returned row clears
  // its stale grade as it goes back to submitted for re-grading.
  const existing = await loadEditableSubmission(
    prisma,
    tenantId,
    assignmentId,
    studentId,
  );
  const clearGrade =
    existing?.status === 'returned'
      ? {
          score: null,
          letter_grade: null,
          feedback: null,
          graded_by: null,
          graded_at: null,
        }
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
  return persistStudentSubmission(prisma, {
    assignmentId,
    studentId,
    tenantId,
    existing,
    data,
  });
}

/**
 * Student-draft write path for assignment_submissions — saves in-progress work
 * with status 'draft' (NOT 'submitted'), so the submit endpoint still owns the
 * flip to 'submitted'. Same JWT-derived student + tenant + enrolled/published
 * checks as submit (via resolveStudentAndAssignment). No due-date gate: a
 * student may keep editing a draft past due until they actually submit. The
 * write creates on the natural key or compare-and-sets the sampled row, so a
 * draft replay cannot overwrite a concurrent grade.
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
  const existing = await loadEditableSubmission(
    prisma,
    tenantId,
    assignmentId,
    studentId,
  );
  const clearGrade =
    existing?.status === 'returned'
      ? {
          score: null,
          letter_grade: null,
          feedback: null,
          graded_by: null,
          graded_at: null,
        }
      : {};
  // A field the caller did not send is UNTOUCHED, not blanked.
  //
  // `dto.text_content ?? null` nulled the stored answer on any partial save —
  // a notes-only autosave, or a client that had failed to load the draft in
  // the first place (the portal read `text_content` off a response that only
  // ever carries `submission_text`, so its editor started empty and the next
  // Save Draft wrote that emptiness over the student's work). A draft save is
  // a PATCH; only what was sent may change.
  //
  // An explicit empty string still clears the field: that is a deliberate
  // "delete my answer", and it is distinguishable from `undefined`.
  const data = {
    ...(dto.text_content !== undefined
      ? { submission_text: dto.text_content }
      : {}),
    ...(dto.submission_notes !== undefined
      ? { submission_notes: dto.submission_notes }
      : {}),
    status: 'draft',
    updated_at: new Date(),
    ...clearGrade,
  };
  return persistStudentSubmission(prisma, {
    assignmentId,
    studentId,
    tenantId,
    existing,
    data,
  });
}
