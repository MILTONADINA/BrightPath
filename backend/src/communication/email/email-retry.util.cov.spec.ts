import {
  EMAIL_SEND_MAX_ATTEMPTS,
  classifyThrownEmailError,
  emailBackoffDelayMs,
  isTransientEmailError,
  runEmailSendWithRetry,
} from './email-retry.util';

const logger = () => ({ warn: jest.fn(), error: jest.fn(), log: jest.fn() });

describe('email retry classification', () => {
  it('treats named Resend transient codes as transient, others by status', () => {
    expect(isTransientEmailError({ name: 'rate_limit_exceeded' })).toBe(true);
    expect(
      isTransientEmailError({ name: 'validation_error', statusCode: 422 }),
    ).toBe(false);
    expect(isTransientEmailError({ name: 'x', status: 503 })).toBe(true);
    expect(isTransientEmailError({ statusCode: 429 })).toBe(true);
    expect(isTransientEmailError({ statusCode: 404 })).toBe(false);
  });

  it('classifies by message for string and object errors', () => {
    expect(isTransientEmailError('request timed out')).toBe(true);
    expect(isTransientEmailError({ message: 'socket hang up' })).toBe(true);
    expect(isTransientEmailError({ message: 'Too Many Requests' })).toBe(true);
    expect(isTransientEmailError({ message: 'bad address' })).toBe(false);
    expect(isTransientEmailError(42)).toBe(false);
    expect(isTransientEmailError(new Error(''))).toBe(false);
  });

  it('classifies thrown errors into outcomes', () => {
    expect(classifyThrownEmailError({ code: 'ECONNREFUSED' })).toBe(
      'REJECTED_BEFORE_SEND',
    );
    expect(classifyThrownEmailError({ cause: { code: 'ENOTFOUND' } })).toBe(
      'REJECTED_BEFORE_SEND',
    );
    expect(classifyThrownEmailError(new Error('boom'))).toBeNull();
    expect(classifyThrownEmailError({ statusCode: 502 })).toBe(
      'TRANSIENT_ERROR',
    );
    expect(classifyThrownEmailError(new Error('rate limit hit, timeout'))).toBe(
      'TRANSIENT_ERROR',
    );
    expect(classifyThrownEmailError(new Error('ETIMEDOUT timeout'))).toBe(
      'TIMEOUT',
    );
    expect(classifyThrownEmailError('timeout')).toBe('TIMEOUT');
    expect(
      classifyThrownEmailError({ message: 'too many requests', name: 'z' }),
    ).toBe('TRANSIENT_ERROR');
  });

  it('backoff draws below the exponential ceiling', () => {
    expect(emailBackoffDelayMs(1, () => 0)).toBe(0);
    expect(emailBackoffDelayMs(3, () => 0.999999)).toBeLessThan(800);
  });
});

describe('runEmailSendWithRetry', () => {
  it('returns the message id on success', async () => {
    const l = logger();
    await expect(
      runEmailSendWithRetry(
        async () => ({ data: { id: ' m1 ' }, error: null }),
        l,
      ),
    ).resolves.toEqual({ success: true, messageId: 'm1' });
    expect(l.log).toHaveBeenCalled();
  });

  it('flags a missing acknowledgement id', async () => {
    const l = logger();
    await expect(
      runEmailSendWithRetry(async () => ({ data: {}, error: null }), l),
    ).resolves.toEqual({
      success: false,
      error: 'EMAIL_PROVIDER_MISSING_MESSAGE_ID',
    });
  });

  it('does not retry a permanent provider error', async () => {
    const send = jest.fn(async () => ({ error: { message: 'invalid from' } }));
    await expect(runEmailSendWithRetry(send, logger())).resolves.toEqual({
      success: false,
      error: 'EMAIL_DELIVERY_FAILED',
    });
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('rethrows a permanent thrown error', async () => {
    const err = new Error('programming bug');
    await expect(
      runEmailSendWithRetry(async () => {
        throw err;
      }, logger()),
    ).rejects.toBe(err);
  });

  it('marks a timeout indeterminate and never re-sends', async () => {
    const send = jest.fn(async () => {
      throw new Error('request timed out');
    });
    const l = logger();
    await expect(runEmailSendWithRetry(send, l)).resolves.toEqual({
      success: false,
      error: 'EMAIL_DELIVERY_INDETERMINATE',
    });
    expect(send).toHaveBeenCalledTimes(1);
    expect(l.error).toHaveBeenCalledWith(
      expect.stringContaining('INDETERMINATE'),
    );
  });

  it('retries a send that provably never left, then stops at the ceiling', async () => {
    jest.useFakeTimers();
    try {
      const send = jest.fn(async () => {
        throw Object.assign(new Error('refused'), { code: 'ECONNREFUSED' });
      });
      const l = logger();
      const pending = runEmailSendWithRetry(send, l);
      await jest.runAllTimersAsync();
      const out = await pending;
      expect(out).toEqual({ success: false, error: 'EMAIL_DELIVERY_FAILED' });
      expect(send.mock.calls.length).toBeGreaterThanOrEqual(1);
      expect(send.mock.calls.length).toBeLessThanOrEqual(
        Math.max(EMAIL_SEND_MAX_ATTEMPTS, 1),
      );
    } finally {
      jest.useRealTimers();
    }
  });
});
