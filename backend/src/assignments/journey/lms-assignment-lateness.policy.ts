/**
 * FR-011 / FR-012 / US-64.4 lateness facts (pure). A lateness fact is recorded beside the
 * attempt and never changes a mark. No penalty exists in this feature: LB-07-VALUES sets the
 * late/missing treatment to 'none' until the school signs an effective-dated assessment
 * policy, so late work and indeterminate delay route to a typed human review instead.
 */

export type LatenessClassification =
  'ON_TIME' | 'LATE' | 'WITHIN_EXTENSION' | 'REVIEW_REQUIRED';
export type LatenessReviewState = 'NONE' | 'OPEN' | 'REVIEWED';

export interface LatenessInput {
  receiptAt: Date;
  dueAt: Date | null;
  extensionDueAt: Date | null;
  /** Client-declared transfer start; it can only route to review, never grant on-time. */
  transferStartedAt: Date | null;
}

export interface LatenessFact {
  classification: LatenessClassification;
  reviewState: LatenessReviewState;
}

export function classifyLateness(input: LatenessInput): LatenessFact {
  const receipt = input.receiptAt.getTime();
  if (!input.dueAt || receipt <= input.dueAt.getTime()) {
    return { classification: 'ON_TIME', reviewState: 'NONE' };
  }
  if (input.extensionDueAt && receipt <= input.extensionDueAt.getTime()) {
    return { classification: 'WITHIN_EXTENSION', reviewState: 'NONE' };
  }
  const effectiveDue = Math.max(
    input.dueAt.getTime(),
    input.extensionDueAt ? input.extensionDueAt.getTime() : 0,
  );
  const started = input.transferStartedAt?.getTime();
  if (
    started !== undefined &&
    Number.isFinite(started) &&
    started <= effectiveDue &&
    started <= receipt
  ) {
    return { classification: 'REVIEW_REQUIRED', reviewState: 'OPEN' };
  }
  // No approved policy exists (FR-012): late work is a fact routed to review, never rejected.
  return { classification: 'LATE', reviewState: 'OPEN' };
}

/** Authoritative school-local receipt instant, e.g. `2026-11-10T14:05:09 Africa/Nairobi`. */
export function schoolLocalReceipt(receiptAt: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(receiptAt);
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? '00';
  return `${get('year')}-${get('month')}-${get('day')}T${get('hour')}:${get('minute')}:${get('second')} ${timeZone}`;
}

/**
 * Effective-dated assessment policy (FR-012). No policy record exists in the schema and
 * LB-07-VALUES has not delivered a signed version, so the resolver answers null and every
 * operation that depends on a policy (APPLY_POLICY, result RETURN/PUBLISH review rule) is
 * refused rather than defaulted.
 */
export interface LmsAssessmentPolicy {
  policyVersionId: string;
  effectiveFrom: Date;
  allowsReturn: boolean;
  allowsPublish: boolean;
}

export function resolveEffectiveAssessmentPolicy(
  _scope: { tenantId: string; organizationId: string },
  _at: Date,
): LmsAssessmentPolicy | null {
  return null;
}
