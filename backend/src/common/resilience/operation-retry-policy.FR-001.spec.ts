import {
  decideOperationRetry,
  isInternalOnlyOperation,
  resolveOperationForRoute,
  resolveOperationRetryPolicy,
} from './operation-retry-policy.helper';
import {
  OPERATION_RETRY_POLICY_CATALOGUE,
  type CataloguedOperationPolicy,
} from './operation-retry-policy.catalogue';
import {
  classifyThrownEmailError,
  EMAIL_SEND_MAX_ATTEMPTS,
  EMAIL_SEND_OPERATION_ID,
  runEmailSendWithRetry,
} from '../../communication/email/email-retry.util';

const logger = () => ({ warn: jest.fn(), error: jest.fn(), log: jest.fn() });

describe('FR-001 retry, timeout, circuit and disable behaviour is declared per operation', () => {
  afterEach(() => jest.useRealTimers());

  it('FR-001 every catalogue entry declares effect class, attempts, timeout, circuit and disable', () => {
    const ids = OPERATION_RETRY_POLICY_CATALOGUE.map((e) => e.operationId);
    expect(new Set(ids).size).toBe(ids.length);
    for (const entry of OPERATION_RETRY_POLICY_CATALOGUE) {
      expect([
        'READ',
        'IDEMPOTENT_INTERNAL',
        'NON_IDEMPOTENT_EXTERNAL',
      ]).toContain(entry.effectClass);
      expect(
        Number.isInteger(entry.maxAttempts) && entry.maxAttempts >= 1,
      ).toBe(true);
      expect(
        'timeoutMs' in entry && 'circuit' in entry && 'disabled' in entry,
      ).toBe(true);
      expect(entry.basis).toMatch(/^backend\/src\//);
    }
  });

  it('FR-001 an undeclared operation is never retried (deny-by-default)', () => {
    expect(resolveOperationRetryPolicy('finance.unknown.collect')).toBeNull();
    expect(
      decideOperationRetry(
        'finance.unknown.collect',
        1,
        'REJECTED_BEFORE_SEND',
      ),
    ).toEqual({
      decision: 'UNDECLARED',
      reason: 'no_declared_policy',
    });
  });

  it('FR-001 a disabled declaration answers DISABLED before any retry', () => {
    const disabled: CataloguedOperationPolicy[] = [
      { ...OPERATION_RETRY_POLICY_CATALOGUE[0], disabled: true },
    ];
    expect(
      decideOperationRetry(
        EMAIL_SEND_OPERATION_ID,
        1,
        'REJECTED_BEFORE_SEND',
        false,
        disabled,
      ).decision,
    ).toBe('DISABLED');
  });

  it('FR-001 the e-mail send is a NON_IDEMPOTENT_EXTERNAL effect: a timeout is INDETERMINATE, a provider answer is not repeated', () => {
    expect(
      resolveOperationRetryPolicy(EMAIL_SEND_OPERATION_ID)?.effectClass,
    ).toBe('NON_IDEMPOTENT_EXTERNAL');
    expect(
      decideOperationRetry(EMAIL_SEND_OPERATION_ID, 1, 'TIMEOUT').decision,
    ).toBe('MARK_INDETERMINATE');
    expect(
      decideOperationRetry(EMAIL_SEND_OPERATION_ID, 1, 'TRANSIENT_ERROR')
        .decision,
    ).toBe('DO_NOT_RETRY');
    expect(
      decideOperationRetry(EMAIL_SEND_OPERATION_ID, 1, 'REJECTED_BEFORE_SEND')
        .decision,
    ).toBe('RETRY');
    expect(
      decideOperationRetry(
        EMAIL_SEND_OPERATION_ID,
        EMAIL_SEND_MAX_ATTEMPTS,
        'REJECTED_BEFORE_SEND',
      ).decision,
    ).toBe('DO_NOT_RETRY');
  });

  it('FR-001 thrown send failures are classified by whether the provider may have acted', () => {
    expect(
      classifyThrownEmailError(
        Object.assign(new Error('x'), { code: 'ECONNREFUSED' }),
      ),
    ).toBe('REJECTED_BEFORE_SEND');
    expect(
      classifyThrownEmailError(
        Object.assign(new TypeError('fetch failed'), {
          cause: { code: 'ENOTFOUND' },
        }),
      ),
    ).toBe('REJECTED_BEFORE_SEND');
    expect(classifyThrownEmailError(new Error('socket hang up'))).toBe(
      'TIMEOUT',
    );
    expect(classifyThrownEmailError(new Error('Too Many Requests'))).toBe(
      'TRANSIENT_ERROR',
    );
    expect(
      classifyThrownEmailError(new Error('invalid from address')),
    ).toBeNull();
  });

  it('FR-001 the generic e-mail retry sends a timed-out message exactly once', async () => {
    jest.useFakeTimers();
    const send = jest.fn().mockRejectedValue(new Error('ETIMEDOUT'));
    const outcome = runEmailSendWithRetry(send, logger());
    await jest.runAllTimersAsync();
    await expect(outcome).resolves.toEqual({
      success: false,
      error: 'EMAIL_DELIVERY_INDETERMINATE',
    });
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('FR-001 retained requests map to catalogued operations only through declared routes', () => {
    const restore = resolveOperationForRoute('post', '/api/v1/backup/restore');
    expect(restore?.operationId).toBe('backup.tenant.restore');
    expect(isInternalOnlyOperation(restore)).toBe(true);
    expect(
      resolveOperationForRoute('POST', '/api/v1/finance/payments'),
    ).toBeNull();
    expect(isInternalOnlyOperation(null)).toBe(false);
    expect(
      isInternalOnlyOperation(
        resolveOperationRetryPolicy(EMAIL_SEND_OPERATION_ID),
      ),
    ).toBe(false);
  });
});
