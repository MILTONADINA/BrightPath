/**
 * FR-029 / BP-PAYMENT-REFUND-001 failure classification.
 *
 * A 404 RELEASE.OPERATION.DISABLED is the standard disabled answer while the
 * refund operation is not admitted. It must classify as "disabled" with a
 * clear message (never be reported as a not-found crash), and an effectful
 * call with no response must stay indeterminate.
 */
import { describe, expect, it } from 'vitest';
import {
  classifyLedgerRefundFailure,
  isRefundOperationDisabled,
  REFUNDS_UNAVAILABLE_MESSAGE,
} from '@/lib/api/financial/ledger-refund-failure';

const disabled = {
  response: {
    status: 404,
    data: { success: false, data: null, error: { code: 'RELEASE.OPERATION.DISABLED', message: 'x' } },
  },
};

describe('classifyLedgerRefundFailure', () => {
  it('reads the disabled code from the envelope, whatever the HTTP status', () => {
    expect(classifyLedgerRefundFailure(disabled, { effectful: true })).toEqual({
      kind: 'disabled',
      code: 'RELEASE.OPERATION.DISABLED',
      message: REFUNDS_UNAVAILABLE_MESSAGE,
    });
    expect(isRefundOperationDisabled(disabled)).toBe(true);
    expect(
      isRefundOperationDisabled({
        response: { status: 503, data: { error: { code: 'RELEASE.OPERATION.DISABLED' } } },
      }),
    ).toBe(true);
  });

  it('explains a 409 as a refund that is not applied yet or not allowed', () => {
    expect(
      classifyLedgerRefundFailure(
        { response: { status: 409, data: { error: { code: 'FINANCE.STATE.INVALID' } } } },
        { effectful: true },
      ).message,
    ).toBe('This refund has not been applied yet, so there is nothing to confirm.');
    expect(
      classifyLedgerRefundFailure(
        { response: { status: 409, data: { error: { code: 'FINANCE.APPROVAL.SAME_ACTOR' } } } },
        { effectful: true },
      ).message,
    ).toBe('A different person must approve this refund.');
  });

  it('keeps an effectful call with no response indeterminate', () => {
    const failure = classifyLedgerRefundFailure(new Error('Network Error'), { effectful: true });
    expect(failure.kind).toBe('indeterminate');
    expect(failure.message).toContain('not confirmed yet');
  });

  it('reads a 403 capability denial as denied, not as disabled', () => {
    const failure = classifyLedgerRefundFailure(
      { response: { status: 403, data: { error: { code: 'FINANCE.CAPABILITY.DENIED' } } } },
      { effectful: true },
    );
    expect(failure.kind).toBe('denied');
    expect(failure.message).toBe('You do not have permission to refund this payment.');
  });

  it('maps validation and rate-limit answers to clear messages', () => {
    expect(
      classifyLedgerRefundFailure(
        { response: { status: 422, data: { error: { code: 'VALIDATION.FIELD.INVALID' } } } },
        { effectful: true },
      ).kind,
    ).toBe('validation');
    expect(
      classifyLedgerRefundFailure({ response: { status: 429, data: {} } }, { effectful: true }).kind,
    ).toBe('rate_limited');
  });
});
