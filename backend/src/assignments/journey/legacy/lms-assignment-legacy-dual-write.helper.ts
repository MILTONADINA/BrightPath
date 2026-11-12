import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';
import type { JourneyAssignmentScope } from '../../lms-assignment-journey.helper';
import { latestLatenessClassification } from '../lms-assignment-attempt.helper';
import { legacyLatenessProjection } from '../../../lms/lms-submit-policy.helper';

/**
 * Feature 64 Rollout step (2) "dual-write attempts and results alongside the old
 * assignment_submissions columns". The journey rows are authoritative; the legacy row is a
 * read-compatibility projection written after the journey commit so old readers keep working
 * until read cutover (step 4). It is idempotent, never carries a file URL (FR-007: file_urls
 * is always []), and never overwrites a row that a grader has already moved on.
 *
 * assignment_submissions has no organization_id column, so the school leaf is enforced by
 * reading the journey row with tenant + organization + assignment predicates first and then
 * writing the legacy row with tenant + assignment + student predicates (FR-013).
 */

const EMPTY_FILE_URLS = [] as Prisma.InputJsonValue;

function isP2002(error: unknown): boolean {
  return (error as { code?: string } | null)?.code === 'P2002';
}

export interface LegacySubmissionDualWrite {
  scope: Pick<JourneyAssignmentScope, 'tenantId' | 'organizationId' | 'assignmentId'>;
  attemptId: string;
  /** Grader-facing note of the old /assignments body; kept on the legacy row only. */
  notes?: string;
}

/** Projects one COMMITTED attempt onto the legacy row; answers the legacy row id or null. */
export async function dualWriteLegacySubmission(
  prisma: PrismaService,
  input: LegacySubmissionDualWrite,
): Promise<string | null> {
  const { scope } = input;
  const attempt = await prisma.assignment_attempts.findFirst({
    where: {
      id: input.attemptId,
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      assignment_id: scope.assignmentId,
      state: 'COMMITTED',
    },
    select: { student_id: true, text_body: true, receipt_at: true },
  });
  if (!attempt) return null;
  const lateness = await latestLatenessClassification(prisma, scope, input.attemptId);
  const { status } = legacyLatenessProjection(lateness);
  const data = {
    submission_text: attempt.text_body,
    file_urls: EMPTY_FILE_URLS,
    status,
    submitted_at: attempt.receipt_at,
    updated_at: new Date(),
    ...(input.notes !== undefined ? { submission_notes: input.notes } : {}),
  };
  const key = {
    tenant_id: scope.tenantId,
    assignment_id: scope.assignmentId,
    student_id: attempt.student_id,
  };
  let existing = await prisma.assignment_submissions.findFirst({
    where: key,
    select: { id: true, status: true },
  });
  if (!existing) {
    try {
      const created = await prisma.assignment_submissions.create({
        data: { ...key, ...data },
        select: { id: true },
      });
      return created.id;
    } catch (error) {
      if (!isP2002(error)) throw error;
      existing = await prisma.assignment_submissions.findFirst({
        where: key,
        select: { id: true, status: true },
      });
      if (!existing) throw error;
    }
  }
  // Only an unsubmitted draft is projected over; a submitted, graded or returned row is
  // already the projection of this (or a backfilled) attempt and is left untouched.
  if (existing.status === 'draft') {
    await prisma.assignment_submissions.updateMany({
      where: { id: existing.id, ...key, status: 'draft' },
      data,
    });
  }
  return existing.id;
}

export interface LegacyResultDualWrite {
  scope: Pick<JourneyAssignmentScope, 'tenantId' | 'organizationId'>;
  submission: { id: string; assignment_id: string; student_id: string };
  attemptId: string;
  resultVersion: number;
  state: string;
  actorId: string;
  letterGrade?: string;
}

/**
 * Projects the latest result version onto the legacy score/feedback columns. A replay of an
 * older intent (a version that has since been superseded) never rewrites them, so the legacy
 * columns always mirror the newest version and earlier versions stay in assignment_results.
 */
export async function dualWriteLegacyResult(
  prisma: PrismaService,
  input: LegacyResultDualWrite,
): Promise<void> {
  const { scope, submission } = input;
  const latest = await prisma.assignment_results.findFirst({
    where: {
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      attempt_id: input.attemptId,
    },
    orderBy: { result_version: 'desc' },
    select: { result_version: true, score: true, feedback: true, created_at: true },
  });
  if (!latest || latest.result_version !== input.resultVersion) return;
  await prisma.assignment_submissions.updateMany({
    where: {
      id: submission.id,
      tenant_id: scope.tenantId,
      assignment_id: submission.assignment_id,
      student_id: submission.student_id,
    },
    data: {
      score: latest.score,
      feedback: latest.feedback,
      status: input.state === 'RETURNED' ? 'returned' : 'graded',
      graded_by: input.actorId,
      graded_at: latest.created_at,
      updated_at: new Date(),
      ...(input.letterGrade !== undefined ? { letter_grade: input.letterGrade } : {}),
    },
  });
}
