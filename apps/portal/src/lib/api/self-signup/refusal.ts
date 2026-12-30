import { WebSessionError, classifyFailure } from '@/lib/api/auth/web-session-helpers';

export const SIGNUP_APPROVER_PROMPT = 'This step needs a school-named approver. Invite another person and name them as an approver before retrying this step. You cannot approve your own work. Other steps that do not need approval remain available.';

/** Closed, presentation-only refusal. No server message or protected payload is rendered. */
export class SignupApproverRequiredError extends WebSessionError {
  readonly code = 'SCHOOL_APPROVER_REQUIRED';
  constructor(headers?: Headers) {
    super('refused', 403, headers);
  }
}

export function signupRefusalMessage(error: unknown, fallback: string): string {
  return error instanceof SignupApproverRequiredError ? SIGNUP_APPROVER_PROMPT : fallback;
}

export function signupRefusal(status: number, body: unknown, headers?: Headers): WebSessionError {
  if (status === 403 && typeof body === 'object' && body !== null) {
    const code = 'code' in body ? body.code : undefined;
    const nested = 'error' in body ? body.error : undefined;
    const nestedCode = typeof nested === 'object' && nested !== null && 'code' in nested ? nested.code : undefined;
    if (code === 'SCHOOL_APPROVER_REQUIRED' || nestedCode === 'SCHOOL_APPROVER_REQUIRED') {
      return new SignupApproverRequiredError(headers);
    }
  }
  return new WebSessionError(classifyFailure(status, body), status, headers);
}
