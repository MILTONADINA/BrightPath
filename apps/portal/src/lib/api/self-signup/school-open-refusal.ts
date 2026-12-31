import { WebSessionError, classifyFailure } from '@/lib/api/auth/web-session-helpers';

/** Closed, presentation-only list. Unknown server text is never rendered. */
export const SCHOOL_OPEN_REFUSALS = {
  SCHOOL_TRIAL_OFFER_UNAVAILABLE: 'School opening is not available yet. No trial offer is published yet. Nothing was created and no payment details are needed.',
  SCHOOL_SIGNUP_DUPLICATE_SCHOOL: 'You already opened a school with this name in this country. Sign in to that school instead.',
  SCHOOL_SIGNUP_OPERATOR_DECISION_REQUIRED: 'Another school for this person or email needs a platform decision first.',
} as const;
export type SchoolOpenRefusalCode = keyof typeof SCHOOL_OPEN_REFUSALS;

export class SchoolOpenRefusedError extends WebSessionError {
  constructor(readonly code: SchoolOpenRefusalCode, status: number, headers?: Headers) {
    super('refused', status, headers);
  }
}
const isCode = (value: unknown): value is SchoolOpenRefusalCode =>
  typeof value === 'string' && Object.prototype.hasOwnProperty.call(SCHOOL_OPEN_REFUSALS, value);

export function schoolOpenRefusal(status: number, body: unknown, headers?: Headers): WebSessionError {
  const nested = typeof body === 'object' && body !== null && 'error' in body ? body.error : undefined;
  const code = typeof nested === 'object' && nested !== null && 'code' in nested ? nested.code : undefined;
  return isCode(code)
    ? new SchoolOpenRefusedError(code, status, headers)
    : new WebSessionError(classifyFailure(status, body), status, headers);
}
