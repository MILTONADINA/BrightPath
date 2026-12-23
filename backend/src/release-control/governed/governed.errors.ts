/**
 * Refusals of the governed records (feature 55 GR-02/GR-03). The codes are
 * listed for the shared error registry, which has its own owner.
 */
import { HttpException } from '@nestjs/common';
import { Prisma } from '@prisma/client';

const REFUSALS = {
  GOVERNED_OPERATOR_NOT_NAMED: [
    403,
    'This operation needs a named platform operator.',
  ],
  GOVERNED_DRAFTER_NOT_AUTHORIZED: [
    403,
    'You are not authorized to draft this record for this school.',
  ],
  GOVERNED_APPROVER_NOT_NAMED: [
    403,
    'This school has not named you to approve this record. Invite a second person and name them as approver.',
  ],
  GOVERNED_SELF_APPROVAL_REFUSED: [
    403,
    'The drafter cannot publish. Invite a second person and name them as approver.',
  ],
  GOVERNED_RECORD_NOT_FOUND: [404, 'Record not found.'],
  GOVERNED_VERSION_CONFLICT: [409, 'The record moved; reload and retry.'],
  GOVERNED_VERSION_STALE: [409, 'A newer version is already published.'],
  GOVERNED_ALREADY_PUBLISHED: [409, 'This draft is already published.'],
  IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST: [
    409,
    'This key is already bound to a different request.',
  ],
  EVIDENCE_HOLD_TARGET_UNKNOWN: [422, 'Nothing of this school has this id.'],
  EVIDENCE_HOLD_EXPIRY_PAST: [422, 'The expiry must be in the future.'],
  EVIDENCE_HOLD_NOTHING_TO_RELEASE: [409, 'No hold is in force to release.'],
  EVIDENCE_HOLD_LEGAL_NOT_RELEASABLE: [409, 'A legal hold is not released.'],
  EVIDENCE_HOLD_TARGET_PURGED: [409, 'This file has already been removed.'],
  EVIDENCE_HOLD_CLEANUP_RUNNING: [
    409,
    'This file is being cleaned up. Retry the publication shortly.',
  ],
  EVIDENCE_HOLD_CLEANUP_INDETERMINATE: [
    409,
    'The last cleanup of this file did not confirm whether its bytes remain.',
  ],
  EXAM_RESULT_LEARNER_UNKNOWN: [422, 'No current learner of this school.'],
  EXAM_RESULT_SUBJECT_UNKNOWN: [422, 'No such subject.'],
  CATALOGUE_OPERATION_NOT_COMPILED: [
    422,
    'The release artifact holds no record of this operation.',
  ],
  CATALOGUE_ENTRY_IMMUTABLE: [409, 'This operation id already has an entry.'],
  CATALOGUE_ARTIFACT_CHANGED: [
    409,
    'The compiled record changed since the draft; draft it again.',
  ],
  CALLBACK_OPERATION_UNKNOWN: [422, 'No provider contract has this operation.'],
  CALLBACK_ACCOUNT_SCOPE_UNKNOWN: [422, 'Unknown tenant or school.'],
  CALLBACK_ROUTE_BOUND_TO_ANOTHER_TENANT: [
    409,
    'This provider account is bound to another tenant.',
  ],
} as const satisfies Record<string, readonly [number, string]>;

export type GovernedCode = keyof typeof REFUSALS;

export function refusal(code: GovernedCode): HttpException {
  const [status, message] = REFUSALS[code];
  return new HttpException({ code, message }, status);
}

export function isDuplicate(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  );
}
