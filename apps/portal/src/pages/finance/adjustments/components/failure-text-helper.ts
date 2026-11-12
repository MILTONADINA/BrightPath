/**
 * Plain English text for every feature 18 failure (OWNER-UX-001). Screens
 * choose wording by failure kind and stable code, never by HTTP status.
 */
import type { FinanceAdjustmentsFailure } from '@/lib/api/financial/finance-adjustments/errors';

export interface FailureText {
  title: string;
  body: string;
  severity: 'error' | 'warning' | 'info';
}

const CODE_TEXT: Readonly<Record<string, Omit<FailureText, 'severity'>>> = {
  'FINANCE.REFERENCE.CONFLICT': {
    title: 'This reference is already recorded',
    body: 'A record with this reference already exists in this reference type. Check the existing record. Do not record it again.',
  },
  'FINANCE.INTENT.REUSED_WITH_DIFFERENT_REQUEST': {
    title: 'This request was already sent with different details',
    body: 'Start a new record instead of changing one that was already sent.',
  },
  'FINANCE.HEADROOM.EXCEEDED': {
    title: 'Refused: not enough remaining value',
    body: 'The amount is more than the value still remaining on the source record. Nothing was changed.',
  },
  'FINANCE.BASE.STALE': {
    title: 'The source has changed',
    body: 'Another correction was approved since you started. Load the source again and use the current base version.',
  },
  'FINANCE.STATE.INVALID': {
    title: 'This action is no longer possible',
    body: 'The record is not in a state that allows this action. Load it again to see its current state.',
  },
  'FINANCE.CURRENCY.MISMATCH': {
    title: 'Currency does not match',
    body: 'The currency must be the same as the currency of the source record.',
  },
  'FINANCE.AMOUNT.NOT_REPRESENTABLE': {
    title: 'Amount has too many decimal places',
    body: 'The amount has more decimal places than this currency allows. It was not rounded.',
  },
  'FINANCE.APPROVAL.SAME_ACTOR': {
    title: 'A different person must approve',
    body: 'The person who prepared this correction cannot also approve it.',
  },
  'FINANCE.APPROVAL.LIMIT_EXCEEDED': {
    title: 'Above your approval limit',
    body: 'This amount needs approval from someone with a higher limit.',
  },
  'FINANCE.EXPORT.TOO_LARGE': {
    title: 'Export is too large',
    body: 'Choose an earlier as-of time or ask your administrator about the export limit.',
  },
};

const KIND_TEXT: Readonly<Record<FinanceAdjustmentsFailure['kind'], FailureText>> = {
  denied: {
    title: 'Not available to you',
    body: 'You do not have access to this action, or it is not enabled for your school.',
    severity: 'warning',
  },
  offline: {
    title: 'You are offline',
    body: 'Nothing was sent and nothing has been saved to send later. Try again when you are online.',
    severity: 'warning',
  },
  indeterminate: {
    title: 'Result unknown',
    body: 'The request may or may not have been recorded. Trying again with the same details is safe and will not record it twice.',
    severity: 'warning',
  },
  conflict: { title: 'Conflict', body: 'This conflicts with an existing record.', severity: 'error' },
  refused: { title: 'Refused', body: 'The server refused this request. Nothing was changed.', severity: 'error' },
  validation: { title: 'Check the details', body: 'Some details are missing or not valid.', severity: 'error' },
  not_found: {
    title: 'Not found',
    body: 'No record with this ID is available to you.',
    severity: 'error',
  },
  rate_limited: {
    title: 'Too many requests',
    body: 'Wait a short time, then try again.',
    severity: 'warning',
  },
  error: { title: 'Something went wrong', body: 'The request could not be completed.', severity: 'error' },
};

export function failureText(failure: FinanceAdjustmentsFailure): FailureText {
  const base = KIND_TEXT[failure.kind];
  const specific = CODE_TEXT[failure.code];
  if (!specific || failure.kind === 'denied' || failure.kind === 'offline') return base;
  return { ...specific, severity: base.severity };
}

export function isHeadroomRefusal(failure: FinanceAdjustmentsFailure | null): boolean {
  return failure?.code === 'FINANCE.HEADROOM.EXCEEDED';
}
