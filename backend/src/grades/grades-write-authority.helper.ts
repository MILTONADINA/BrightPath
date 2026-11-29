import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import type { RoleCapability } from '../auth/role-grants/first-school-role.catalogue';
import {
  assertAssessmentsReviewable,
  assertGradesReviewable,
} from '../hod/grade-review-target.helper';
import {
  GRADE_VERIFY_CAPABILITY,
  gradeReviewRefusal,
} from '../hod/hod-grade-verify-capability.helper';
import { notFoundGrade } from './grades-revision-target.helper';
import type { GradeRevisionAction } from './dto/grade-revision.dto';

/**
 * The legacy grade WRITE routes (marks, not review): each needs the list A
 * capability feature 01 names for the act, in the school of the target's
 * subject department, through the same helper path as the review routes
 * (grade-review-target.helper: grant first, target read with tenant + granted
 * schools, so "not yours" is "not there"). A role label never admits (Write
 * scope: "a role label or rank (`teacher`, `hod`, `exam_officer`,
 * `principal`) grants none"); the teaching-assignment / HOD ownership checks
 * that follow only narrow. The principal is the non-impersonated caller
 * (gradeVerifierPrincipalId), so an impersonator never borrows a grant.
 *
 *   draft     POST /grades, /grades/upsert, /grades/bulk, /grades/bulk-upsert,
 *             PATCH /grades/:id, POST /grades/assessments/:id/import
 *             BP-GRADE-DRAFT-001, FR-004 "The platform MUST save one
 *             authorized learner assessment grade draft with exact base and
 *             provenance." Each bulk row is one such draft.
 *   correct / withdraw   POST /grades/:id/revisions (by `action`)
 *             BP-GRADE-CORRECT-001, FR-010 "The platform MUST append one
 *             reasoned authorized grade correction as a linked version."
 *             BP-GRADE-WITHDRAW-001, FR-011 "The platform MUST withdraw one
 *             published grade from the current projection without erasing
 *             history."
 *   decision  POST /grades/:id/revisions/:revisionId/decision
 *             BP-GRADE-APPROVE-001, FR-008 "The platform MUST approve or
 *             reject one eligible grade version under configured separation
 *             of duties"; FR-014 self-approval refused.
 *   delete    DELETE /grades/:id: feature 01 names no capability for erasing
 *             a grade (FR-014: "a published grade is corrected or withdrawn
 *             only by appending a reasoned version"), so it is refused for
 *             everyone (deny by default).
 */
export const GRADE_DRAFT_CAPABILITY: RoleCapability = 'BP-GRADE-DRAFT-001';

const REVISION_CAPABILITY: Readonly<
  Record<GradeRevisionAction, RoleCapability>
> = {
  CORRECT: 'BP-GRADE-CORRECT-001',
  WITHDRAW: 'BP-GRADE-WITHDRAW-001',
};

/** The draft-write missing answer: names no id, so every target looks alike. */
const draftTargetNotFound = () =>
  new DomainException(
    ErrorCode.RESOURCE_NOT_FOUND,
    'One or more assessments were not found',
  );
const gradeTargetNotFound = () =>
  new DomainException(ErrorCode.RESOURCE_NOT_FOUND, 'Grade not found');

/** Draft writes naming assessments (create, upsert, bulk, import). */
export async function assertGradeDraftsAuthorable(
  prisma: PrismaService,
  tenantId: string,
  principalId: string,
  assessmentIds: readonly string[],
): Promise<void> {
  await assertAssessmentsReviewable(
    prisma,
    tenantId,
    assessmentIds,
    { userId: principalId },
    {
      capabilities: [GRADE_DRAFT_CAPABILITY],
      notFound: draftTargetNotFound,
      allowAuthor: true,
    },
  );
}

/** PATCH /grades/:id: a draft edit of one existing grade. */
export async function assertGradeDraftEditable(
  prisma: PrismaService,
  tenantId: string,
  principalId: string,
  gradeId: string,
): Promise<void> {
  await assertGradesReviewable(
    prisma,
    tenantId,
    { userId: principalId },
    [gradeId],
    {
      capabilities: [GRADE_DRAFT_CAPABILITY],
      notFound: gradeTargetNotFound,
      allowAuthor: true,
    },
  );
}

/** The ownership-service entry for the draft writes of GradesController. */
export type GradeDraftTarget =
  { assessmentIds: readonly string[] } | { gradeId: string };

export function authorizeGradeDraft(
  prisma: PrismaService,
  target: GradeDraftTarget,
  tenantId: string,
  principalId: string,
): Promise<void> {
  return 'gradeId' in target
    ? assertGradeDraftEditable(prisma, tenantId, principalId, target.gradeId)
    : assertGradeDraftsAuthorable(
        prisma,
        tenantId,
        principalId,
        target.assessmentIds,
      );
}

/** DELETE /grades/:id: no capability is named for this act (deny by default). */
export function refuseGradeDelete(): Promise<never> {
  return Promise.reject(gradeReviewRefusal('unnamed_capability'));
}

/** POST /grades/:id/revisions: CORRECT or WITHDRAW by the requested action. */
export async function assertGradeRevisionRequestable(
  prisma: PrismaService,
  tenantId: string,
  principalId: string,
  gradeId: string,
  action: GradeRevisionAction,
): Promise<void> {
  await assertGradesReviewable(
    prisma,
    tenantId,
    { userId: principalId },
    [gradeId],
    {
      capabilities: [REVISION_CAPABILITY[action]],
      notFound: () => notFoundGrade(gradeId),
      allowAuthor: true,
    },
  );
}

/**
 * POST /grades/:id/revisions/:revisionId/decision: approval of the revised
 * version; whoever entered the grade may not approve it (FR-014).
 */
export async function assertGradeRevisionDecidable(
  prisma: PrismaService,
  tenantId: string,
  principalId: string,
  gradeId: string,
): Promise<void> {
  await assertGradesReviewable(
    prisma,
    tenantId,
    { userId: principalId },
    [gradeId],
    {
      capabilities: [GRADE_VERIFY_CAPABILITY],
      notFound: () => notFoundGrade(gradeId),
    },
  );
}
