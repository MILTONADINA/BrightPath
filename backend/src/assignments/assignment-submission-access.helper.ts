import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  assertCanGradeAssignment,
  type GradeableAssignment,
} from './assignment-grade-authz';
import { learnerReadableAssignmentIds } from './assignment-learner-visibility.helper';

interface SubmissionAccessRow {
  student_id: string;
  status?: string;
  lms_assignments: GradeableAssignment | null;
}

interface CallerAccess {
  tenantId: string;
  userId: string;
  roles?: string[];
  callerStudentId: string | null;
}

export async function resolveSubmissionTenant(
  prisma: PrismaService,
  userId: string,
): Promise<string | null> {
  const profile = await prisma.profiles.findUnique({
    where: { id: userId },
    select: { tenant_id: true },
  });
  return profile?.tenant_id ?? null;
}

export async function resolveCallerStudentId(
  prisma: PrismaService,
  userId: string,
  tenantId: string,
): Promise<string | null> {
  const student = await prisma.students.findFirst({
    where: { profile_id: userId, tenant_id: tenantId, deleted_at: null },
    select: { id: true },
  });
  return student?.id ?? null;
}

/** Enforce student self-access or the shared staff assignment authorization. */
export async function assertSubmissionRowAccessible(
  prisma: PrismaService,
  access: CallerAccess,
  submission: SubmissionAccessRow,
): Promise<void> {
  if (access.callerStudentId) {
    if (submission.student_id !== access.callerStudentId) {
      throw new NotFoundException('Submission not found');
    }
    return;
  }
  if (!submission.lms_assignments) {
    throw new NotFoundException('Submission not found');
  }
  await assertCanGradeAssignment(prisma, {
    tenantId: access.tenantId,
    assignment: submission.lms_assignments,
    userId: access.userId,
    roles: access.roles,
  });
}

/**
 * Return only rows the caller may read. A broad per-student staff read can span
 * several subjects, so unauthorized rows are filtered rather than making one
 * unrelated subject hide otherwise-authorized work. Authorization decisions
 * are cached per assignment scope to avoid repeating the same teaching lookup.
 */
export async function filterSubmissionRowsForCaller<
  T extends SubmissionAccessRow,
>(prisma: PrismaService, access: CallerAccess, submissions: T[]): Promise<T[]> {
  if (access.callerStudentId) {
    return submissions.filter(
      (submission) => submission.student_id === access.callerStudentId,
    );
  }

  const decisions = new Map<string, boolean>();
  const allowed: T[] = [];
  for (const submission of submissions) {
    const assignment = submission.lms_assignments;
    if (!assignment) continue;
    const key = [
      assignment.created_by,
      assignment.class_id,
      assignment.subject_id,
    ].join(':');
    let canAccess = decisions.get(key);
    if (canAccess === undefined) {
      try {
        await assertSubmissionRowAccessible(prisma, access, submission);
        canAccess = true;
      } catch (error) {
        if (!(error instanceof ForbiddenException)) throw error;
        canAccess = false;
      }
      decisions.set(key, canAccess);
    }
    if (canAccess) allowed.push(submission);
  }
  return allowed;
}

/** Resolve and authorize any submission-file upload/delete mutation. */
export async function assertSubmissionFileMutationAllowed(
  prisma: PrismaService,
  params: {
    tenantId: string;
    userId: string;
    roles?: string[];
    submissionId: string;
  },
): Promise<void> {
  const submission = await prisma.assignment_submissions.findFirst({
    where: { id: params.submissionId, tenant_id: params.tenantId },
    select: {
      assignment_id: true,
      student_id: true,
      status: true,
      lms_assignments: {
        select: { created_by: true, class_id: true, subject_id: true },
      },
    },
  });
  if (!submission) throw new NotFoundException('Submission not found');
  const callerStudentId = await resolveCallerStudentId(
    prisma,
    params.userId,
    params.tenantId,
  );
  await assertSubmissionRowAccessible(
    prisma,
    {
      tenantId: params.tenantId,
      userId: params.userId,
      roles: params.roles,
      callerStudentId,
    },
    submission,
  );
  if (callerStudentId && submission.status === 'graded') {
    throw new BadRequestException(
      'Graded submission attachments can no longer be changed',
    );
  }
  // A learner may change only work on an assignment they can still read: the
  // same enrolment + published predicate the submit and draft paths enforce.
  if (callerStudentId) {
    const readable = await learnerReadableAssignmentIds(prisma, {
      tenantId: params.tenantId,
      userId: params.userId,
      assignmentIds: [submission.assignment_id],
    });
    if (!readable.has(submission.assignment_id)) {
      throw new ForbiddenException(
        'You are not enrolled in the class for this assignment',
      );
    }
  }
}
