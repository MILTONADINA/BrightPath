/**
 * BPB-RESEARCH-SUPERVISION FR-011 to FR-015 / US-77.6 to US-77.8 - examination.
 *
 * Pure verdicts for thesis submission, examiner appointment, external review and
 * viva state, defence recording, the examiner's decision and correction cycles.
 * Each verdict names one stable code (EXAMINER_NOT_ELIGIBLE, VERSION_CONFLICT,
 * AUTHORITY_MISSING, OUTCOME_NOT_ISSUED, ...). Nothing here defaults a
 * programme value: the external-examiner, viva and vocabulary rules are inputs,
 * and a missing rule keeps the state pending rather than inventing a review.
 *
 * Spec: features/feature-77-research-supervision.md FR-011..FR-015, US-77.6..8,
 * Edge Cases (identical bytes dedupe, one-byte difference is a new version,
 * examiner swap never changes the examined bytes, superseded correction base).
 */

import {
  evaluateSchoolInterval,
  type ResearchSchoolInterval,
} from './research-school-time.helper';

export const EXAMINATION_CODES = {
  VERSION_CONFLICT: 'VERSION_CONFLICT',
  IDEMPOTENCY_CONFLICT: 'IDEMPOTENCY_CONFLICT',
  EXAMINER_NOT_ELIGIBLE: 'EXAMINER_NOT_ELIGIBLE',
  AUTHORITY_MISSING: 'AUTHORITY_MISSING',
  OUTCOME_NOT_ISSUED: 'OUTCOME_NOT_ISSUED',
  RULE_NOT_CONFIGURED: 'RULE_NOT_CONFIGURED',
  REASON_REQUIRED: 'REASON_REQUIRED',
} as const;

// ----------------------------------------------------------- submission (FR-011)

export interface SubmittedVersion {
  readonly version: number;
  readonly contentDigest: string;
  readonly intentId: string;
  readonly receiptId: string;
}

export type SubmissionVerdict =
  | {
      readonly ok: true;
      readonly status: 'created' | 'replayed';
      readonly version: number;
      readonly receiptId: string;
    }
  | {
      readonly ok: false;
      readonly code:
        | typeof EXAMINATION_CODES.IDEMPOTENCY_CONFLICT
        | typeof EXAMINATION_CODES.VERSION_CONFLICT;
    };

/**
 * One idempotent submission of exact bytes. The same digest always returns the
 * same version and receipt (replay). A different digest is a new version. A reused
 * intent carrying different bytes is an idempotency conflict.
 */
export function evaluateThesisSubmission(
  existing: readonly SubmittedVersion[],
  input: { readonly contentDigest: string; readonly intentId: string },
): SubmissionVerdict {
  const sameBytes = existing.find(
    (version) => version.contentDigest === input.contentDigest,
  );
  if (sameBytes) {
    return {
      ok: true,
      status: 'replayed',
      version: sameBytes.version,
      receiptId: sameBytes.receiptId,
    };
  }
  const reusedIntent = existing.find(
    (version) => version.intentId === input.intentId,
  );
  if (reusedIntent)
    return { ok: false, code: EXAMINATION_CODES.IDEMPOTENCY_CONFLICT };
  const next =
    existing.length === 0
      ? 1
      : Math.max(...existing.map((version) => version.version)) + 1;
  return {
    ok: true,
    status: 'created',
    version: next,
    receiptId: `receipt:${input.contentDigest.slice(0, 16)}:${next}`,
  };
}

// ----------------------------------------------------------- examiner (FR-012, FR-013)

export interface ExaminerRule {
  /** Null means the programme has not decided; refuse, never default. */
  readonly externalExaminerRequired: boolean | null;
  readonly vivaRequired: boolean | null;
}

export interface ExaminerCandidate {
  readonly examinerId: string;
  readonly detectedRelatedPersonIds: readonly string[];
  readonly declaredRelatedPersonIds: readonly string[];
  readonly external: boolean;
}

export interface ExaminerContext {
  readonly studentId: string;
  readonly supervisorId: string;
}

/**
 * Appoints an examiner only when the rule is configured, the examiner is not the
 * supervisor (the supervisor cannot be the sole examiner), and there is no declared
 * or undisclosed relationship to the student or supervisor.
 */
export function evaluateExaminerAppointment(
  rule: ExaminerRule | null,
  candidate: ExaminerCandidate,
  context: ExaminerContext,
):
  | { readonly ok: true; readonly external: boolean }
  | { readonly ok: false; readonly code: string } {
  if (rule === null || rule.externalExaminerRequired === null) {
    return { ok: false, code: EXAMINATION_CODES.RULE_NOT_CONFIGURED };
  }
  // External examination exists only where the programme rule requires it (FR-013).
  if (candidate.external && !rule.externalExaminerRequired) {
    return { ok: false, code: EXAMINATION_CODES.EXAMINER_NOT_ELIGIBLE };
  }
  const people = [context.studentId, context.supervisorId];
  if (candidate.examinerId === context.supervisorId) {
    return { ok: false, code: EXAMINATION_CODES.EXAMINER_NOT_ELIGIBLE };
  }
  const declared = candidate.declaredRelatedPersonIds.some((id) =>
    people.includes(id),
  );
  const undisclosed = candidate.detectedRelatedPersonIds.some(
    (id) => !candidate.declaredRelatedPersonIds.includes(id),
  );
  if (declared || undisclosed)
    return { ok: false, code: EXAMINATION_CODES.EXAMINER_NOT_ELIGIBLE };
  return { ok: true, external: candidate.external };
}

/** Examiner identity is minimised: only a stable reference and the purpose leave the module. */
export function minimisedExaminerView(examinerId: string): {
  readonly examinerRef: string;
  readonly purpose: 'examination';
} {
  return { examinerRef: examinerId.slice(0, 8), purpose: 'examination' };
}

// ----------------------------------------------------------- review state (FR-013)

export interface ReviewReceipt {
  readonly examinerId: string;
  readonly external: boolean;
  readonly dueAt: number;
  readonly receiptReceived: boolean;
  readonly vivaRecorded: boolean;
}

export type ReviewState =
  | { readonly state: 'completed' }
  | {
      readonly state: 'pending';
      readonly reason:
        'receipt_missing' | 'viva_missing' | 'rule_not_configured';
      readonly overdue: boolean;
      readonly examinerId: string;
    };

/**
 * A review is completed only when the receipt is held and any programme-required
 * viva is recorded. A lost receipt or an omitted viva stays pending with the
 * original examiner identity; it is never invented as complete.
 */
export function evaluateReviewState(
  receipt: ReviewReceipt,
  rule: ExaminerRule | null,
  now: number,
): ReviewState {
  const overdue = now > receipt.dueAt;
  if (rule === null || rule.vivaRequired === null) {
    return {
      state: 'pending',
      reason: 'rule_not_configured',
      overdue,
      examinerId: receipt.examinerId,
    };
  }
  if (!receipt.receiptReceived) {
    return {
      state: 'pending',
      reason: 'receipt_missing',
      overdue,
      examinerId: receipt.examinerId,
    };
  }
  if (rule.vivaRequired && !receipt.vivaRecorded) {
    return {
      state: 'pending',
      reason: 'viva_missing',
      overdue,
      examinerId: receipt.examinerId,
    };
  }
  return { state: 'completed' };
}

// ----------------------------------------------------------- defence and decision (FR-014)

export const DEFENCE_ATTENDANCE = [
  'attended',
  'absent',
  'not_recorded',
] as const;
export type DefenceAttendance = (typeof DEFENCE_ATTENDANCE)[number];

export interface DefenceInput {
  readonly interval: ResearchSchoolInterval;
  /** Explicit accommodation text, or the literal 'none'. Null is refused. */
  readonly accommodation: string | null;
  readonly attendance: DefenceAttendance;
  readonly vocabularyVersion: string | null;
}

/** A defence is recorded with the school-local interval, accommodation and vocabulary version. */
export function evaluateDefenceRecord(
  input: DefenceInput,
): { readonly ok: true } | { readonly ok: false; readonly code: string } {
  const interval = evaluateSchoolInterval(input.interval);
  if (!interval.ok) return { ok: false, code: 'DEFENCE_INTERVAL_INVALID' };
  if (input.accommodation === null || input.accommodation.trim() === '') {
    return { ok: false, code: 'ACCOMMODATION_REQUIRED' };
  }
  if (
    input.vocabularyVersion === null ||
    input.vocabularyVersion.trim() === ''
  ) {
    return { ok: false, code: EXAMINATION_CODES.RULE_NOT_CONFIGURED };
  }
  return { ok: true };
}

export interface DecisionInput {
  readonly label: string;
  readonly vocabulary: {
    readonly version: string;
    readonly labels: readonly string[];
  } | null;
  readonly issuerIsAppointedExaminer: boolean;
  readonly issuerAuthorityActive: boolean;
  readonly attendance: DefenceAttendance;
  readonly reasons: readonly string[];
}

/**
 * Only the appointed, currently authorised examiner issues a decision, with reasons,
 * a label from the programme vocabulary, and recorded attendance. Scheduling or
 * missing attendance alone never produces a result.
 */
export function evaluateDefenceDecision(
  input: DecisionInput,
):
  | { readonly ok: true; readonly vocabularyVersion: string }
  | { readonly ok: false; readonly code: string } {
  if (input.vocabulary === null)
    return { ok: false, code: EXAMINATION_CODES.RULE_NOT_CONFIGURED };
  if (!input.issuerAuthorityActive || !input.issuerIsAppointedExaminer) {
    return { ok: false, code: EXAMINATION_CODES.AUTHORITY_MISSING };
  }
  if (!input.vocabulary.labels.includes(input.label)) {
    return { ok: false, code: 'DECISION_LABEL_NOT_APPROVED' };
  }
  if (input.attendance !== 'attended')
    return { ok: false, code: EXAMINATION_CODES.OUTCOME_NOT_ISSUED };
  if (!input.reasons.some((reason) => reason.trim() !== '')) {
    return { ok: false, code: EXAMINATION_CODES.REASON_REQUIRED };
  }
  return { ok: true, vocabularyVersion: input.vocabulary.version };
}

// ----------------------------------------------------------- corrections (FR-015)

export interface CorrectionCycle {
  readonly intentId: string;
  readonly examinedVersion: number;
  readonly resubmittedVersion: number;
}

export type CorrectionVerdict =
  | {
      readonly ok: true;
      readonly status: 'created' | 'replayed';
      readonly resubmittedVersion: number;
    }
  | { readonly ok: false; readonly code: string };

/**
 * A correction binds to the exact examined base. A replay of the same intent returns
 * the same result. A superseded base is a VERSION_CONFLICT and discards nothing. A
 * caller without correction authority is refused without touching any version.
 */
export function evaluateCorrectionResubmission(
  cycles: readonly CorrectionCycle[],
  examinedVersions: readonly number[],
  input: {
    readonly intentId: string;
    readonly baseVersion: number;
    readonly authorityActive: boolean;
  },
): CorrectionVerdict {
  if (!input.authorityActive)
    return { ok: false, code: EXAMINATION_CODES.AUTHORITY_MISSING };
  const replay = cycles.find((cycle) => cycle.intentId === input.intentId);
  if (replay)
    return {
      ok: true,
      status: 'replayed',
      resubmittedVersion: replay.resubmittedVersion,
    };
  const latest =
    examinedVersions.length === 0 ? 0 : Math.max(...examinedVersions);
  if (input.baseVersion !== latest)
    return { ok: false, code: EXAMINATION_CODES.VERSION_CONFLICT };
  const nextVersion =
    Math.max(0, ...cycles.map((cycle) => cycle.resubmittedVersion)) + 1;
  return { ok: true, status: 'created', resubmittedVersion: nextVersion };
}
