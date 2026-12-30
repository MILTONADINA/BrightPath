import type { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { LmsQuizJourneyCapability } from '../common/capabilities/lms-quiz-journey.capabilities';
import {
  LMS_ATTEMPT_SELECT,
  lmsQuizNotFound,
  writeLmsQuizAudit,
} from './lms-quiz-journey.helper';
import { findLiveQuizAssignment } from './lms-quiz-journey-publish.helper';
import type { LmsQuizCapabilityGrants } from './lms-quiz-journey-ports';
import {
  signalAuthorizationDenied,
  signalDeadlineConflict,
  type LmsDenialOperation,
} from './lms-quiz-journey-signals.helper';
import type { AssignmentReaderClient } from '../teacher/teaching-assignee.helper';

/**
 * Attempt reads and authority checks for BPB-LMS-QUIZ-JOURNEY (FR-002). Every read carries
 * tenant + leaf school + attempt/publication predicates; another learner's attempt and a
 * foreign record answer the same 404.
 */

type Tx = Prisma.TransactionClient;

export type LmsAttemptState = Prisma.lms_attempt_timingGetPayload<{
  select: typeof LMS_ATTEMPT_SELECT;
}>;

/** The caller's learner record in this school (students.profile_id is the auth user). */
export async function resolveCallerLearnerId(
  tx: Pick<Tx, 'students'>,
  tenantId: string,
  organizationId: string,
  userId: string,
): Promise<string | null> {
  const row = await tx.students.findFirst({
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      profile_id: userId,
      deleted_at: null,
    },
    select: { id: true },
  });
  return row?.id ?? null;
}

/** Current learner relationship: an active enrolment in the publication's section. */
export async function findCurrentRelationship(
  tx: Pick<Tx, 'student_enrollments'>,
  tenantId: string,
  organizationId: string,
  learnerId: string,
  classSectionId: string,
): Promise<string | null> {
  const row = await tx.student_enrollments.findFirst({
    where: {
      tenant_id: tenantId,
      student_id: learnerId,
      class_section_id: classSectionId,
      status: 'enrolled',
      deleted_at: null,
      students: {
        tenant_id: tenantId,
        organization_id: organizationId,
        deleted_at: null,
      },
    },
    select: { id: true },
  });
  return row?.id ?? null;
}

export async function loadAttempt(
  tx: Pick<Tx, 'lms_attempt_timing'>,
  tenantId: string,
  organizationId: string,
  attemptId: string,
): Promise<LmsAttemptState> {
  const row = await tx.lms_attempt_timing.findFirst({
    where: {
      id: attemptId,
      tenant_id: tenantId,
      organization_id: organizationId,
    },
    select: LMS_ATTEMPT_SELECT,
  });
  if (!row) throw lmsQuizNotFound();
  return row;
}

export async function loadPublication(
  tx: Pick<Tx, 'lms_quiz_publications'>,
  tenantId: string,
  organizationId: string,
  publicationId: string,
) {
  const row = await tx.lms_quiz_publications.findFirst({
    where: {
      id: publicationId,
      tenant_id: tenantId,
      organization_id: organizationId,
    },
  });
  if (!row) throw lmsQuizNotFound();
  return row;
}

/** The owning learner only; any other caller gets the identical not-found body. */
export async function assertAttemptOwner(
  tx: Pick<Tx, 'students'>,
  tenantId: string,
  organizationId: string,
  userId: string,
  attempt: LmsAttemptState,
  operation: LmsDenialOperation = 'lms.attempt.answer',
): Promise<string> {
  const learnerId = await resolveCallerLearnerId(
    tx,
    tenantId,
    organizationId,
    userId,
  );
  if (!learnerId || learnerId !== attempt.learner_id) {
    signalAuthorizationDenied(operation, 'NOT_ATTEMPT_OWNER');
    throw lmsQuizNotFound();
  }
  return learnerId;
}

/**
 * Staff authority for one publication: the named capability (deny-by-default grants) AND a live
 * assignment to the publication's section and subject. Stale or missing authority: 404, no leak.
 */
export async function assertStaffAuthority(
  tx: Pick<Tx, 'class_subjects'> & AssignmentReaderClient,
  grants: LmsQuizCapabilityGrants,
  capability: LmsQuizJourneyCapability,
  tenantId: string,
  organizationId: string,
  actorId: string,
  publication: { class_section_id: string; subject_id: string },
): Promise<void> {
  const held = await grants.holds(
    { tenantId, organizationId },
    actorId,
    capability,
  );
  if (!held) {
    signalAuthorizationDenied('lms.quiz.staff', 'CAPABILITY_MISSING');
    throw lmsQuizNotFound();
  }
  const assignment = await findLiveQuizAssignment(
    tx,
    tenantId,
    organizationId,
    actorId,
    publication.class_section_id,
    publication.subject_id,
    new Date(),
  );
  if (!assignment) {
    signalAuthorizationDenied('lms.quiz.staff', 'ASSIGNMENT_STALE');
    throw lmsQuizNotFound();
  }
}

/** Compare-and-set on the attempt row; a lost race is a 409 the client retries by reading. */
export async function casAttempt(
  tx: Pick<Tx, 'lms_attempt_timing'>,
  tenantId: string,
  organizationId: string,
  attempt: LmsAttemptState,
  data: Prisma.lms_attempt_timingUpdateManyMutationInput,
): Promise<void> {
  const result = await tx.lms_attempt_timing.updateMany({
    where: {
      id: attempt.id,
      tenant_id: tenantId,
      organization_id: organizationId,
      row_version: attempt.row_version,
    },
    data: { ...data, row_version: { increment: 1 }, updated_at: new Date() },
  });
  if (result.count !== 1) {
    signalDeadlineConflict(
      attempt.publication_id,
      attempt.id,
      'concurrent_change',
    );
    throw new DomainException(
      ErrorCode.LMS_ATTEMPT_DEADLINE_CONFLICT,
      'The attempt changed concurrently. Read it again.',
    );
  }
}

/**
 * Finalize at server ordering and record the reconciliation of a deadline-based outcome
 * (expiry or reconnect), all on the caller's transaction with its audit fact.
 */
export async function finalizeAttempt(
  tx: Pick<
    Tx,
    'lms_attempt_timing' | 'lms_attempt_reconciliations' | 'audit_logs'
  >,
  input: {
    tenantId: string;
    organizationId: string;
    actorId: string;
    attempt: LmsAttemptState;
    status: 'submitted' | 'auto_submitted' | 'expired';
    finalAt: Date;
    source: 'learner' | 'deadline' | 'staff';
    receiptId: string;
    submitIntentId?: string;
    clientReportedAt?: string;
    reconciliation?: { caseKind: string; intentId: string; digest: string };
  },
): Promise<void> {
  await casAttempt(tx, input.tenantId, input.organizationId, input.attempt, {
    status: input.status,
    final_at: input.finalAt,
    final_source: input.source,
    receipt_id: input.receiptId,
    submit_intent_id: input.submitIntentId ?? null,
    client_reported_at: input.clientReportedAt ?? null,
  });
  if (input.reconciliation) {
    await tx.lms_attempt_reconciliations.create({
      data: {
        tenant_id: input.tenantId,
        organization_id: input.organizationId,
        attempt_id: input.attempt.id,
        case_kind: input.reconciliation.caseKind,
        outcome: 'finalized',
        final_status: input.status,
        actor_id: input.actorId,
        intent_id: input.reconciliation.intentId,
        request_digest: input.reconciliation.digest,
      },
    });
  }
  await writeLmsQuizAudit(
    tx,
    input.tenantId,
    input.actorId,
    `lms.attempt.${input.status}`,
    'lms_attempt',
    input.attempt.id,
    {
      final_source: input.source,
      receipt_id: input.receiptId,
    },
  );
}
