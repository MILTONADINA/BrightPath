import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { SaveDraftDto } from './dto/save-draft.dto';
import { assertStudentEnrolledInAssignmentClass } from './assignment-grade-authz';
import { atTimestampVersion } from '../common/timestamp-version';
import type { LmsAssignmentAttemptService } from './journey/lms-assignment-attempt.service';
import type { LmsAssignmentJourneyLegacySubmitDto } from './journey/legacy/lms-assignment-legacy.dto';
import {
  type LegacySubmitOutcome,
  submitThroughJourney,
} from './journey/legacy/lms-assignment-legacy-submit.helper';

/**
 * A GRADED submission is final — block any edit (submit or draft-save) that
 * would silently discard the grade by overwriting the row. Returns the existing
 * status so a 'returned' (sent-back-for-resubmission) row can clear its stale
 * grade on the way back to 'submitted'.
 */
async function loadEditableSubmission(
  prisma: PrismaService,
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
      existing = await loadEditableSubmission(prisma, assignmentId, studentId);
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
    where: { id: existing.id },
  });
  if (!saved) throw new ConflictException('Submission no longer exists');
  return saved;
}

/**
 * Resolve the JWT-bound student + the in-tenant published assignment, asserting
 * the student is enrolled in the assignment's class. tenant_id + the acting
 * student are derived from the JWT (tenantId from req.user.tenant_id; the
 * student row via profile_id === req.user.sub), NEVER from the client body. The
 * RLS-bypassing Prisma role makes these in-code checks mandatory. Used by the
 * draft path; the submit path delegates to the journey attempt service, which
 * applies the stricter tenant + school-leaf + current-enrolment scope.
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
      is_published: true,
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
 * Student-submit path for POST /assignments/:id/submit (Feature 64 legacy cutover).
 *
 * It no longer writes assignment_submissions directly. It delegates to the one
 * LmsAssignmentAttemptService through submitThroughJourney (the same function the
 * POST /lms/assignments/:id/submit route uses), which creates a numbered,
 * version-bound attempt with intent_id + Idempotency-Key and one of the five
 * outcomes (FR-006), records the lateness fact beside it (FR-011) and dual-writes
 * the legacy row for read compatibility with file_urls always empty (FR-007).
 *
 * Late work is no longer refused when allow_late_submission is false: that refusal
 * was a penalty without an approved assessment policy (FR-012, LB-07-VALUES 'none').
 * The student is the verified principal (FR-013); the body never names a learner.
 */
export async function submitStudentAssignment(
  prisma: PrismaService,
  attempts: Pick<LmsAssignmentAttemptService, 'submit'>,
  params: {
    assignmentId: string;
    tenantId: string;
    dto: LmsAssignmentJourneyLegacySubmitDto;
    userId?: string;
    idempotencyHeader?: string;
  },
): Promise<LegacySubmitOutcome> {
  const { assignmentId, tenantId, dto, userId } = params;
  if (!userId) {
    throw new ForbiddenException('No authenticated student');
  }
  return submitThroughJourney(prisma, attempts, {
    tenantId,
    userId,
    assignmentId,
    intentId: dto.intent_id,
    text: dto.text_content ?? null,
    notes: dto.submission_notes,
    idempotencyHeader: params.idempotencyHeader,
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
