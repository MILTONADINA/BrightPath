import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import type { JourneyAssignmentScope } from '../lms-assignment-journey.helper';

/**
 * Feature 64 journey reads over feature 65's attempt model (DC-1: lms_assignment_attempts,
 * lms_attempt_versions, lms_submission_receipts, lms_lateness_facts). The journey never writes
 * an attempt: drafts, submission, receipts and withdrawal belong to the /lms attempt services.
 * Every query predicates tenant + school leaf + attempt (Prisma bypasses RLS).
 */

/** Feature 65 attempt states; a draft is learner-private and never graded. */
export const LMS_ATTEMPT_STATES = ['draft', 'submitted', 'withdrawn', 'superseded', 'corrected'] as const;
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
 * Latest lateness classification: the journey's review fact when one exists (backfilled
 * history and typed reviews), else feature 65's derived fact as LATE / ON_TIME. Nothing else
 * is inferred.
 */
export async function latestLatenessClassification(
  prisma: PrismaService,
  scope: LeafScope,
  attemptId: string,
): Promise<string | null> {
  const where = { tenant_id: scope.tenantId, organization_id: scope.organizationId, attempt_id: attemptId };
  const reviewed = await prisma.assignment_lateness_facts.findFirst({
    where,
    orderBy: { fact_version: 'desc' },
    select: { classification: true },
  });
  if (reviewed) return reviewed.classification;
  const derived = await prisma.lms_lateness_facts.findFirst({
    where,
    orderBy: { derived_at: 'desc' },
    select: { is_late: true },
  });
  if (!derived) return null;
  return derived.is_late ? 'LATE' : 'ON_TIME';
}

/** Receipt instant, current file reference and lateness of one attempt. */
export async function attemptFacts(
  prisma: PrismaService,
  scope: LeafScope,
  attemptId: string,
): Promise<AttemptFacts> {
  const where = { tenant_id: scope.tenantId, organization_id: scope.organizationId, attempt_id: attemptId };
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
  scope: Pick<JourneyAssignmentScope, 'tenantId' | 'organizationId' | 'assignmentId' | 'maxScore'>,
  policyVersion: number,
): Promise<{ policyVersionId: string | null; maxScore: Prisma.Decimal | null }> {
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
