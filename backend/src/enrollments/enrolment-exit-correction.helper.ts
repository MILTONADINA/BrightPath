import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { EnrolmentExitCorrectionDto } from './dto/enrolment-exit-correction.dto';

/**
 * BP-PROGRESSION-WITHDRAW-001 (feature 14 FR-010, US-14.5, Failure Modes row
 * "Withdrawal reason or date wrong"): a wrong withdrawal reason or date is
 * corrected by APPENDING a linked correction fact; the prior exit, its end
 * events, and every financial, academic and audit row stay as they were.
 *
 * OPEN QUESTION (recorded 2026-11-12): the feature spec and BLUEPRINT.md name
 * no correction route, no correction table and no correction authority. Until
 * an owner decision supplies them, the correction operation is DISABLED and
 * deny-by-default: the route exists only so discovery and the release profile
 * can name it, and it answers RELEASE.OPERATION.DISABLED before any domain
 * read. No migration or Prisma model is added for it.
 */
export const ENROLMENT_EXIT_CORRECTION_ENABLED = false as const;

/** Throws before any domain read while the correction operation is disabled. */
export function assertEnrolmentExitCorrectionEnabled(
  enabled: boolean = ENROLMENT_EXIT_CORRECTION_ENABLED,
): void {
  if (!enabled) {
    throw new DomainException(
      ErrorCode.RELEASE_OPERATION_DISABLED,
      'Operation is not enabled',
    );
  }
}

/** The facts a recorded exit carries that a correction may restate. */
export interface PriorExitFacts {
  exit_id: string;
  enrolment_id: string;
  effective_at: string;
  reason_code: string;
  reason_text: string | null;
}

/** A planned correction: a NEW fact linked to the prior exit. */
export interface PlannedExitCorrection {
  corrects_exit_id: string;
  enrolment_id: string;
  effective_at: string | null;
  reason_code: string | null;
  reason_text: string | null;
}

/**
 * Pure planning step for the (disabled) correction. It never mutates the
 * prior exit: it returns the prior facts frozen and unchanged next to a new
 * linked fact holding only the restated fields. A correction that restates
 * nothing is refused, so an empty append can never pose as a correction.
 */
export function planEnrolmentExitCorrection(
  prior: PriorExitFacts,
  input: Pick<
    EnrolmentExitCorrectionDto,
    'effective_at' | 'reason_code' | 'reason_text'
  >,
): { prior: Readonly<PriorExitFacts>; correction: PlannedExitCorrection } {
  const effectiveAt = input.effective_at ?? null;
  const reasonCode = input.reason_code ?? null;
  const reasonText = input.reason_text ?? null;
  if (effectiveAt === null && reasonCode === null && reasonText === null) {
    throw new DomainException(
      ErrorCode.VALIDATION_FIELD_INVALID,
      'A correction must restate the effective time, reason code or reason text',
    );
  }
  if (effectiveAt !== null && new Date(effectiveAt).getTime() > Date.now()) {
    throw new DomainException(
      ErrorCode.VALIDATION_FIELD_INVALID,
      'effective_at must not be in the future',
    );
  }
  return {
    prior: Object.freeze({ ...prior }),
    correction: {
      corrects_exit_id: prior.exit_id,
      enrolment_id: prior.enrolment_id,
      effective_at: effectiveAt,
      reason_code: reasonCode,
      reason_text: reasonText,
    },
  };
}
