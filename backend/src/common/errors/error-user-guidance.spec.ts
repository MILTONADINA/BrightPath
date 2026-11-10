import { ErrorCode, ERROR_STATUS_MAP } from './error-codes';
import { guidanceFor } from './error-user-guidance';

describe('BPA-UX-ERROR-RECOVERY-AC-001 (FR-010): unknown provider outcome offers check status, never charge-again', () => {
  it('UX.OUTCOME.RECONCILE_REQUIRED maps to CHECK_STATUS and to a reconcile user key', () => {
    expect(guidanceFor(ErrorCode.UX_RECONCILE_REQUIRED)).toEqual({
      user_key: 'error.payment.unknown_outcome',
      next_action: 'CHECK_STATUS',
    });
  });

  it('UX.OUTCOME.RECONCILE_REQUIRED answers 409 (state conflict), per CTO decision 3', () => {
    expect(ERROR_STATUS_MAP[ErrorCode.UX_RECONCILE_REQUIRED]).toBe(409);
  });

  it('no UX outcome code ever yields a RETRY-style action', () => {
    for (const code of [
      ErrorCode.UX_RECONCILE_REQUIRED,
      ErrorCode.UX_CONFIRMATION_STALE,
      ErrorCode.PAYMENT_GATEWAY_ERROR,
    ]) {
      expect(guidanceFor(code).next_action).not.toMatch(/RETRY_PAYMENT|CHARGE/);
      expect(guidanceFor(code).next_action).not.toBe('RETRY_LATER');
    }
  });

  it('a payment gateway error is answered with CHECK_STATUS, not a retry', () => {
    expect(guidanceFor(ErrorCode.PAYMENT_GATEWAY_ERROR).next_action).toBe(
      'CHECK_STATUS',
    );
  });
});

describe('BPA-UX-ERROR-RECOVERY-AC-001 (FR-009): every error carries a plain typed next action', () => {
  it('validation failures ask the user to fix the named fields', () => {
    expect(guidanceFor(ErrorCode.VALIDATION_FIELD_INVALID).next_action).toBe(
      'FIX_FIELDS',
    );
    expect(guidanceFor(ErrorCode.VALIDATION_FIELD_REQUIRED).next_action).toBe(
      'FIX_FIELDS',
    );
  });

  it('a stale confirmation asks the user to review and confirm again', () => {
    expect(guidanceFor(ErrorCode.UX_CONFIRMATION_STALE)).toEqual({
      user_key: 'error.confirmation.stale',
      next_action: 'REVIEW_AND_CONFIRM',
    });
  });

  it('an unknown code gets a category key and never a retry action', () => {
    const g = guidanceFor('SOMETHING.NEW.CODE');
    expect(g.user_key).toBe('error.something.generic');
    expect(g.next_action).toBe('CONTACT_SCHOOL_ADMIN');
  });

  it('internal failures are retryable later, with a generic key', () => {
    expect(guidanceFor('INTERNAL.ERROR')).toEqual({
      user_key: 'error.internal.generic',
      next_action: 'RETRY_LATER',
    });
  });
});
