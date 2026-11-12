/**
 * FR-007 / US-60.5 (BP-BLUEPRINT-0740-001): support (counseling) and money
 * obligations are separate records linked to an approved outcome, each with
 * its own approver. A sanction never carries a fine, and counseling linked to
 * an outcome stays a support record: it is never converted into punishment.
 *
 * The financial path is disabled by default. The spec makes a financial
 * obligation "a separate finance operation referencing the outcome id" and
 * names no finance operation, approver capability or currency authority for
 * it, so no financial link is accepted until that is decided (open question).
 */
export const CONDUCT_OBLIGATION_KINDS = ['support', 'financial'] as const;
export type ConductObligationKind = (typeof CONDUCT_OBLIGATION_KINDS)[number];

/** Obligation kinds that are enabled in this build (deny by default). */
export const ENABLED_OBLIGATION_KINDS: readonly ConductObligationKind[] = [
  'support',
];

export type ConductObligationRefusalCode =
  | 'FINANCIAL_OBLIGATION_DISABLED'
  | 'OUTCOME_NOT_APPROVED'
  | 'APPROVER_NOT_SEPARATE'
  | 'SUPPORT_RECORD_MISMATCH';

export class ConductObligationRefusal extends Error {
  constructor(
    readonly code: ConductObligationRefusalCode,
    message: string,
  ) {
    super(message);
    this.name = 'ConductObligationRefusal';
  }
}

/** Refuse a disabled obligation kind before any record is read or written. */
export function assertObligationKindEnabled(kind: ConductObligationKind): void {
  if (!ENABLED_OBLIGATION_KINDS.includes(kind)) {
    throw new ConductObligationRefusal(
      'FINANCIAL_OBLIGATION_DISABLED',
      'A financial obligation is a separate finance operation and is not enabled',
    );
  }
}

/**
 * The obligation approver is a separately authorized actor: never the person
 * who approved the outcome. An outcome with no recorded approver (a legacy row)
 * is not an approved outcome and cannot carry a linked obligation.
 */
export function assertSeparateObligationApprover(input: {
  obligationApproverId: string;
  outcomeApproverId: string | null;
}): void {
  if (input.outcomeApproverId === null || input.outcomeApproverId === '') {
    throw new ConductObligationRefusal(
      'OUTCOME_NOT_APPROVED',
      'Only an approved outcome can carry a linked obligation',
    );
  }
  if (input.outcomeApproverId === input.obligationApproverId) {
    throw new ConductObligationRefusal(
      'APPROVER_NOT_SEPARATE',
      'The obligation needs an approver other than the outcome approver',
    );
  }
}

/**
 * A support link names a counseling record of the same learner in the same
 * tenant. A counseling record of another learner (or none) is refused.
 */
export function assertSupportRecordMatches(input: {
  supportStudentId: string | null;
  outcomeStudentId: string;
}): void {
  if (input.supportStudentId !== input.outcomeStudentId) {
    throw new ConductObligationRefusal(
      'SUPPORT_RECORD_MISMATCH',
      'The support record must belong to the same learner as the outcome',
    );
  }
}

/** HTTP status for each refusal; a disabled kind is a 403 before any read. */
export const OBLIGATION_REFUSAL_STATUS: Record<
  ConductObligationRefusalCode,
  403 | 404 | 409 | 422
> = {
  FINANCIAL_OBLIGATION_DISABLED: 403,
  OUTCOME_NOT_APPROVED: 409,
  APPROVER_NOT_SEPARATE: 403,
  SUPPORT_RECORD_MISMATCH: 422,
};
