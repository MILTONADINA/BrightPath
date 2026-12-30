import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import type { JourneyAssignmentScope } from '../lms-assignment-journey.helper';
import { classifyLateness } from './lms-assignment-lateness.policy';

/**
 * Feature 64 journey reads over feature 65's attempt model (DC-1: lms_assignment_attempts,
 * lms_attempt_versions, lms_submission_receipts, lms_lateness_facts). The journey never writes
 * an attempt: drafts, submission, receipts and withdrawal belong to the /lms attempt services.
 * Every query predicates tenant + school leaf + attempt (Prisma bypasses RLS).
 */

/** Feature 65 attempt states; a draft is learner-private and never graded. */
export const LMS_ATTEMPT_STATES = [
  'draft',
  'submitted',
  'withdrawn',
  'superseded',
  'corrected',
] as const;
export type LmsAttemptState = (typeof LMS_ATTEMPT_STATES)[number];
export const GRADER_VISIBLE_ATTEMPT_STATES: readonly LmsAttemptState[] = [
  'submitted',
  'withdrawn',
  'superseded',
  'corrected',
];

export interface AttemptBody {
  attemptId: string;
  attemptNo: number;
  state: string;
  submitted: boolean;
  lateness: string | null;
  receiptAt: string | null;
}

export interface AttemptFacts {
  receiptAt: Date | null;
  fileId: string | null;
  lateness: string | null;
}

type LeafScope = Pick<JourneyAssignmentScope, 'tenantId' | 'organizationId'>;

export function attemptBody(
  row: { id: string; attempt_no: number; state: string },
  facts: AttemptFacts,
): AttemptBody {
  return {
    attemptId: row.id,
    attemptNo: row.attempt_no,
    state: row.state,
    // Only a currently submitted attempt reads as submitted (US-64.2).
    submitted: row.state === 'submitted',
    lateness: facts.lateness,
    receiptAt: facts.receiptAt ? facts.receiptAt.toISOString() : null,
  };
}

/**
 * Latest lateness classification. A journey review fact wins (typed reviews and
 * backfill). Otherwise feature 65's derived fact is times only (`is_late`, deadline,
 * receipt). FR-012 classifies an indeterminate transfer — client capture at or before
 * the deadline, receipt after it — as REVIEW_REQUIRED. That is still a fact: no
 * penalty column is read or written. On-time work stays ON_TIME; a late fact with no
 * receipt instant (or a receipt that does not contradict it) stays LATE.
 */
export async function latestLatenessClassification(
  prisma: PrismaService,
  scope: LeafScope,
  attemptId: string,
): Promise<string | null> {
  const where = {
    tenant_id: scope.tenantId,
    organization_id: scope.organizationId,
    attempt_id: attemptId,
  };
  const reviewed = await prisma.assignment_lateness_facts.findFirst({
    where,
    orderBy: { fact_version: 'desc' },
    select: { classification: true },
  });
  if (reviewed) return reviewed.classification;
  const derived = await prisma.lms_lateness_facts.findFirst({
    where,
    orderBy: { derived_at: 'desc' },
    select: { is_late: true, deadline_instant: true, receipt_id: true },
  });
  if (!derived) return null;
  if (!derived.is_late || !derived.deadline_instant) return 'ON_TIME';
  const receipt = derived.receipt_id
    ? await prisma.lms_submission_receipts.findFirst({
        where: {
          id: derived.receipt_id,
          tenant_id: scope.tenantId,
          attempt_id: attemptId,
        },
        select: { received_at: true, client_captured_at: true },
      })
    : null;
  // A late fact is never downgraded: without a receipt instant there is nothing to
  // re-classify, and a receipt that does not contradict lateness stays LATE.
  if (!receipt?.received_at) return 'LATE';
  const deadline = new Date(derived.deadline_instant);
  const { classification } = classifyLateness({
    receiptAt: new Date(receipt.received_at),
    dueAt: deadline,
    extensionDueAt: deadline,
    transferStartedAt: receipt.client_captured_at
      ? new Date(receipt.client_captured_at)
      : null,
  });
  return classification === 'REVIEW_REQUIRED' ? classification : 'LATE';
}

/** Receipt instant, current file reference and lateness of one attempt. */
export async function attemptFacts(
  prisma: PrismaService,
  scope: LeafScope,
  attemptId: string,
): Promise<AttemptFacts> {
  const where = {
    tenant_id: scope.tenantId,
    organization_id: scope.organizationId,
    attempt_id: attemptId,
  };
  const [receipt, version, lateness] = await Promise.all([
    prisma.lms_submission_receipts.findFirst({
      where,
      orderBy: { received_at: 'desc' },
      select: { received_at: true },
    }),
    prisma.lms_attempt_versions.findFirst({
      where,
      orderBy: { version_no: 'desc' },
      select: { file_id: true },
    }),
    latestLatenessClassification(prisma, scope, attemptId),
  ]);
  return {
    receiptAt: receipt?.received_at ?? null,
    fileId: version?.file_id ?? null,
    lateness,
  };
}

/**
 * FR-009 score bound: the maximum of the policy version the attempt is bound to. A legacy
 * assignment never publishes a policy version, so its own max_score stays the bound.
 */
export async function attemptMaxScore(
  prisma: PrismaService | Prisma.TransactionClient,
  scope: Pick<
    JourneyAssignmentScope,
    'tenantId' | 'organizationId' | 'assignmentId' | 'maxScore'
  >,
  policyVersion: number,
): Promise<{
  policyVersionId: string | null;
  maxScore: Prisma.Decimal | null;
}> {
  const policy = await prisma.lms_assignment_policy_versions.findFirst({
    where: {
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      assignment_id: scope.assignmentId,
      version: policyVersion,
    },
    select: { id: true, max_score: true },
  });
  return {
    policyVersionId: policy?.id ?? null,
    maxScore: policy?.max_score ?? scope.maxScore,
  };
}
