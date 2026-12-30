/**
 * Copy and failure classification for the withdraw-learner flow (feature 14,
 * US-14.5). Every visible string is a key here so a reviewed locale can replace
 * it (English is the only enabled language, OWNER-UX-001). Failures are read
 * from the envelope `code` only, never from the HTTP status.
 */
import {
  ENROLMENT_EXIT_ERROR_CODES as CODES,
  type MembershipKind,
  type RetainedHistoryClass,
  type WithdrawReasonCode,
} from '@/lib/api/enrolment-exit';
import {
  DENIED_CODES,
  DISABLED_CODES,
  SESSION_CODES,
  envelopeCode,
  hasServerResponse,
} from '@/lib/domain-persistence/envelope';
import { isSaveOutcomeUnknown } from '@/lib/domain-persistence/save-outcome';

export const WITHDRAW_COPY = {
  title: 'Withdraw learner',
  description: 'End this active enrolment on a chosen date. History is kept.',
  loading: 'Loading enrolment exit details',
  onlineRequired: 'Online required',
  offline: 'You are offline. Nothing was saved.',
  denied: 'You do not have access to this page.',
  session: 'Your session has ended. Sign in again, then retry.',
  rateLimited: 'Too many attempts. Wait a minute, then try again.',
  timeZoneUnavailable:
    'The school time zone is not available, so the effective date cannot be set. Nothing was changed. Try again later.',
  effectiveDateLabel: (timeZone: string) => `Effective date (school time, ${timeZone})`,
  effectiveDateHelp: 'The enrolment ends at the start of this school day. It cannot be in the future.',
  effectiveDateInvalid: 'Choose a date that is today or earlier on the school calendar.',
  reasonCodeLabel: 'Reason',
  reasonTextLabel: 'Reason details (optional)',
  reasonTextHelp: 'Reason (optional). Share only what is needed.',
  reasonTextTooLong: (max: number) => `Keep the reason to ${max} characters or fewer.`,
  willCloseHeading: 'These active memberships will close',
  keptNotice: 'Fees, grades and records are kept.',
  submit: 'Withdraw learner',
  confirmTitle: 'Confirm withdrawal',
  confirmBody: 'This ends the active enrolment on the date you choose. Fees, grades and records are kept.',
  confirmDate: (label: string) => `Effective date: ${label}`,
  confirm: 'Confirm withdrawal',
  cancel: 'Cancel',
  working: 'Withdrawing',
  resultTitle: 'Learner withdrawn',
  resultClosedHeading: 'Memberships closed',
  resultNoneClosed: 'No active membership needed closing.',
  resultRetainedHeading: 'History kept',
  resultEffective: (label: string) => `Effective ${label}`,
  resultReason: (label: string) => `Reason: ${label}`,
  resultEndedOn: (label: string) => `ended ${label}`,
  notActive: 'This enrolment is no longer active, so it cannot be withdrawn. Nothing changed.',
  notFound: 'This enrolment was not found. Nothing changed.',
  unavailable: 'Withdrawal is not available in this release.',
  reused: 'This request was already sent with different details. Nothing changed. Review and confirm again.',
  invalid: 'Some details are not valid. Nothing changed. Check the fields and try again.',
  futureDate: 'The effective date cannot be in the future. Nothing changed. Choose today or earlier.',
  unconfirmed: 'Not confirmed. Confirm again to resolve the same request; it will not withdraw twice.',
  failed: 'The withdrawal did not complete and nothing was confirmed. You can safely try again.',
  loadFailed: 'The enrolment exit details could not be loaded. Try again.',
  retryLoad: 'Try again',
} as const;

export const REASON_CODE_LABEL: Record<WithdrawReasonCode, string> = {
  VOLUNTARY: 'Voluntary withdrawal',
};

/** What the withdrawal closes, before it runs (only active memberships close). */
export const WILL_CLOSE: readonly string[] = [
  'The active enrolment at this school',
  'Any active boarding bed assignment',
  'Any active transport seat assignment',
];

export const MEMBERSHIP_LABEL: Record<MembershipKind, string> = {
  enrolment: 'Enrolment',
  bed: 'Boarding bed',
  transport: 'Transport seat',
};

export const RETAINED_LABEL: Record<RetainedHistoryClass, string> = {
  financial: 'Fees, invoices and payments',
  academic: 'Grades and academic records',
  audit: 'Audit records',
  obligations: 'Open obligations such as library, hostel or fees',
};

export function membershipLabel(kind: string): string {
  return (MEMBERSHIP_LABEL as Record<string, string>)[kind] ?? kind;
}

export function retainedLabel(kind: string): string {
  return (RETAINED_LABEL as Record<string, string>)[kind] ?? kind;
}

export function reasonCodeLabel(code: string): string {
  return (REASON_CODE_LABEL as Record<string, string>)[code] ?? code;
}

export type WithdrawFailureKind =
  | 'denied'
  | 'session'
  | 'unavailable'
  | 'unconfirmed'
  | 'not_found'
  | 'refused'
  | 'reused'
  | 'invalid'
  | 'rate_limited'
  | 'error';

export interface WithdrawFailure {
  kind: WithdrawFailureKind;
  message: string;
  /** Support reference only; never the basis of what the user may do next. */
  code: string | null;
}

/** Classify a failed call by envelope code. No answer, a 408 or an uncoded 5xx means "not confirmed". */
export function classifyWithdrawFailure(error: unknown): WithdrawFailure {
  const code = envelopeCode(error);
  const of = (kind: WithdrawFailureKind, message: string): WithdrawFailure => ({ kind, message, code });
  const C = WITHDRAW_COPY;

  if (!hasServerResponse(error)) return of('unconfirmed', C.unconfirmed);
  if (code !== null && DENIED_CODES.includes(code)) return of('denied', C.denied);
  if (code !== null && SESSION_CODES.includes(code)) return of('session', C.session);
  if (code !== null && DISABLED_CODES.includes(code)) return of('unavailable', C.unavailable);
  if (code === CODES.RATE_LIMITED) return of('rate_limited', C.rateLimited);
  if (code === CODES.NOT_FOUND) return of('not_found', C.notFound);
  if (code === CODES.NOT_ACTIVE) return of('refused', C.notActive);
  if (code === CODES.INTENT_REUSED) return of('reused', C.reused);
  if (code === CODES.VALIDATION_FIELD_INVALID) return of('invalid', C.futureDate);
  if (code === CODES.VALIDATION_FAILED) return of('invalid', C.invalid);
  // INV-VERIFY-191: a 408 or a 5xx with no known code may follow the withdrawal.
  if (isSaveOutcomeUnknown(error)) return of('unconfirmed', C.unconfirmed);
  return of('error', C.failed);
}
