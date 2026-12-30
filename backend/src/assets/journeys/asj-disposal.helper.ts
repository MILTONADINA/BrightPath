import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';

/**
 * Feature 58 disposal policy (FR-007, FR-008). Pure functions.
 *
 * candidate -> valuation/data/safety review -> separation-of-duties approval
 * -> method evidence + accounting reference -> append-only DISPOSED state.
 * A reversal is appended only while custody is verifiably recoverable; after
 * destruction or an external sale only a forward correction is appended.
 */
export const DISPOSAL_METHODS = [
  'TRANSFER',
  'SALE',
  'DONATION',
  'DESTRUCTION',
] as const;
export type DisposalMethod = (typeof DISPOSAL_METHODS)[number];
export type DisposalState =
  'REVIEWED' | 'APPROVED' | 'REFUSED' | 'DISPOSED' | 'REVERSED';

/** Methods after which the asset can never physically return. */
export const IRREVERSIBLE_METHODS: readonly DisposalMethod[] = Object.freeze([
  'DESTRUCTION',
  'SALE',
]);

export function assertReviewComplete(review: {
  valuation: boolean;
  data: boolean;
  safety: boolean;
}): void {
  const missing = Object.entries(review)
    .filter(([, done]) => !done)
    .map(([name]) => name);
  if (missing.length > 0) {
    throw new DomainException(
      ErrorCode.ASSET_DISPOSAL_REVIEW_MISSING,
      'Valuation, data and safety reviews are required before disposal.',
      { missing },
    );
  }
}

/** Requester != approver (also enforced by a CHECK constraint). */
export function assertSeparationOfDuties(
  requestedBy: string,
  approverId: string,
): void {
  if (requestedBy === approverId) {
    throw new DomainException(
      ErrorCode.ASSET_SEPARATION_OF_DUTIES,
      'The disposal requester cannot approve it.',
    );
  }
}

export function assertDisposalState(
  actual: string,
  expected: DisposalState,
): void {
  if (actual !== expected) {
    throw new DomainException(
      ErrorCode.ASSET_TRANSITION_INVALID,
      `The disposal is ${actual}, not ${expected}.`,
    );
  }
}

/** Evidence kind must match the approved method; missing approval denies. */
export function assertEvidenceMatches(
  method: string,
  evidenceKind: string,
): void {
  if (method !== evidenceKind) {
    throw new DomainException(
      ErrorCode.ASSET_DISPOSAL_PRECONDITION_FAILED,
      'The evidence does not match the approved disposal method.',
    );
  }
}

export type ReversalDecision =
  { kind: 'REVERSE' } | { kind: 'FORWARD_CORRECTION_ONLY' };

/**
 * FR-008: reverse only a DISPOSED, reversible-method disposal whose current
 * custody is verified recoverable. Otherwise the caller must append a forward
 * correction; nothing fabricates a return or recovered inventory.
 */
export function decideReversal(input: {
  state: string;
  method: string;
  custodyRecoverable: boolean;
  custodyVerificationRef?: string | null;
}): ReversalDecision {
  assertDisposalState(input.state, 'DISPOSED');
  if (IRREVERSIBLE_METHODS.includes(input.method as DisposalMethod)) {
    return { kind: 'FORWARD_CORRECTION_ONLY' };
  }
  if (!input.custodyRecoverable || !input.custodyVerificationRef?.trim()) {
    return { kind: 'FORWARD_CORRECTION_ONLY' };
  }
  return { kind: 'REVERSE' };
}

export function refuseReversal(): DomainException {
  return new DomainException(
    ErrorCode.ASSET_DISPOSAL_PRECONDITION_FAILED,
    'Custody is not recoverable; append a forward correction instead.',
  );
}

/** A forward correction changes classification or value, never availability. */
export function assertForwardCorrection(input: {
  state: string;
  classification?: string | null;
  valueAmount?: string | null;
  valueCurrency?: string | null;
}): void {
  if (input.state !== 'DISPOSED') {
    throw new DomainException(
      ErrorCode.ASSET_TRANSITION_INVALID,
      'Only a completed disposal can be corrected forward.',
    );
  }
  if (!input.classification && !input.valueAmount) {
    throw new DomainException(
      ErrorCode.VALIDATION_FIELD_REQUIRED,
      'A correction changes the classification or the value.',
    );
  }
  if (input.valueAmount && !input.valueCurrency) {
    throw new DomainException(
      ErrorCode.VALIDATION_FIELD_REQUIRED,
      'A corrected value carries its own currency.',
    );
  }
}
