import type { Prisma, PrismaClient } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { withNaturalKeyLock } from '../common/natural-key-lock.helper';

/**
 * Coded refusals for feature 22. Messages carry no learner, school or tenant
 * identifier (FR-001 non-leaking denial; FR-004 opaque signals).
 */
export const capabilityNotGranted = () =>
  new DomainException(
    ErrorCode.PROGRESSION_CAPABILITY_NOT_GRANTED,
    'This operation is not granted to the caller.',
  );

/** Uniform not-found for out-of-scope and absent ids alike (no existence signal). */
export const membershipResourceNotFound = () =>
  new DomainException(
    ErrorCode.PROGRESSION_RESOURCE_NOT_FOUND,
    'Not found.',
  );

export const intentReusedWithDifferentRequest = () =>
  new DomainException(
    ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
    'intent_id was already used for a different request.',
  );

export const policyMissing = () =>
  new DomainException(
    ErrorCode.PROGRESSION_POLICY_MISSING,
    'No approved progression policy version applies; the school supplies policy values.',
  );

export const policyNotCurrent = () =>
  new DomainException(
    ErrorCode.PROGRESSION_POLICY_NOT_CURRENT,
    'The cited policy version is not the approved version in force.',
  );

export const programmeUnavailable = () =>
  new DomainException(
    ErrorCode.PROGRESSION_PROGRAMME_UNAVAILABLE,
    'This programme type is unavailable pending its own schema and acceptance.',
  );

export const evidenceIncomplete = () =>
  new DomainException(
    ErrorCode.PROGRESSION_EVIDENCE_INCOMPLETE,
    'Evidence required by the policy version is missing, unpublished or contested.',
  );

export const deciderConflict = () =>
  new DomainException(
    ErrorCode.PROGRESSION_DECIDER_CONFLICT,
    'The caller may not decide for this learner (conflict check failed).',
  );

export const transitionConflict = () =>
  new DomainException(
    ErrorCode.PROGRESSION_TRANSITION_CONFLICT,
    'Another transition for this learner took effect first.',
  );

export const noActiveMembership = () =>
  new DomainException(
    ErrorCode.PROGRESSION_MEMBERSHIP_NOT_ACTIVE,
    'The learner has no active membership to transition from.',
  );

export const cohortUnavailable = () =>
  new DomainException(
    ErrorCode.PROGRESSION_COHORT_UNAVAILABLE,
    'The target cohort is not a published cohort of this school.',
  );

export const capacityExceeded = () =>
  new DomainException(
    ErrorCode.PROGRESSION_CAPACITY_EXCEEDED,
    'The target cohort has no remaining capacity.',
  );

export const reentryPriorInvalid = () =>
  new DomainException(
    ErrorCode.PROGRESSION_REENTRY_PRIOR_INVALID,
    'Re-entry needs a prior membership that ended by withdrawal or graduation.',
  );

export const decisionNotApproved = () =>
  new DomainException(
    ErrorCode.PROGRESSION_DECISION_NOT_APPROVED,
    'Only an approved, not yet applied decision can be applied in a batch.',
  );

export const appealSameReviewer = () =>
  new DomainException(
    ErrorCode.PROGRESSION_APPEAL_SAME_REVIEWER,
    'An appeal must be reviewed by a different principal from the original decider.',
  );

export const transferStageNotAllowed = () =>
  new DomainException(
    ErrorCode.TRANSFER_STAGE_NOT_ALLOWED,
    'This stage is not allowed from the transfer state.',
  );

export const transferRecipientUnconfirmed = () =>
  new DomainException(
    ErrorCode.TRANSFER_RECIPIENT_UNCONFIRMED,
    'The destination recipient, basis, expiry and download warning must all be confirmed.',
  );

export const transferPacketFieldNotApproved = () =>
  new DomainException(
    ErrorCode.TRANSFER_PACKET_FIELD_NOT_APPROVED,
    'The handover packet names a field outside the approved minimum packet.',
  );

export const decisionSuperseded = () =>
  new DomainException(
    ErrorCode.PROGRESSION_DECISION_SUPERSEDED,
    'The decision was revoked or amended by a later correction and cannot be applied.',
  );

export const periodUnavailable = () =>
  new DomainException(
    ErrorCode.PROGRESSION_COHORT_UNAVAILABLE,
    'The academic period of the target cohort is not a published period of this school.',
  );

export const idempotencyKeyRequired = () =>
  new DomainException(
    ErrorCode.VALIDATION_FIELD_REQUIRED,
    'An Idempotency-Key header is required for this operation.',
  );

/** A unique violation inside a transition is a concurrent transition that won. */
export function mapTransitionWriteError(error: unknown): unknown {
  if (
    typeof error === 'object' &&
    error !== null &&
    (error as { code?: unknown }).code === 'P2002'
  ) {
    return transitionConflict();
  }
  return error;
}

/**
 * Marks a coded refusal as proven to have committed nothing, so the shared
 * IdempotencyInterceptor releases the Idempotency-Key instead of holding it
 * as INDETERMINATE (FR-003). Call it ONLY for a refusal raised before any
 * write, or inside the transaction that owns the effect (which then rolls
 * back). Any other error stays unmarked and therefore visibly indeterminate.
 */
export function provenNoEffect<T>(error: T): T {
  if (error instanceof DomainException) {
    Object.defineProperty(error, 'provenNoEffect', {
      value: true,
      enumerable: false,
    });
  }
  return error;
}

/**
 * Runs one feature-22 effect as a single transaction under a tenant-bound
 * intent lock. A coded refusal or unique violation thrown by `work` rolled the
 * whole transaction back, so it is returned as a proven-no-effect refusal; any
 * other failure (a lost commit, a dropped connection) is rethrown unmarked.
 */
export async function runMembershipEffect<T>(
  prisma: Pick<PrismaClient, '$transaction'>,
  namespace: string,
  identity: readonly unknown[],
  work: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  try {
    return await withNaturalKeyLock(prisma, namespace, identity, work);
  } catch (error) {
    throw provenNoEffect(mapTransitionWriteError(error));
  }
}
