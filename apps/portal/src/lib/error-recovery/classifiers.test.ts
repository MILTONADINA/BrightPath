import { afterEach, describe, expect, it } from 'vitest';
import {
  isNetworkFailureError,
  isPaymentTimeoutError,
  isQuotaExceededError,
  isRecoverableError,
} from './classifiers';

function setOnLine(value: boolean) {
  Object.defineProperty(window.navigator, 'onLine', { configurable: true, get: () => value });
}

afterEach(() => {
  setOnLine(true);
});

describe('isRecoverableError', () => {
  it('treats transient network, rate-limit and 5xx failures as retryable', () => {
    expect(isRecoverableError(new Error('Request timeout after 30s'))).toBe(true);
    expect(isRecoverableError(new Error('Too many requests'))).toBe(true);
    expect(isRecoverableError({ code: '503' })).toBe(true);
  });

  it('does not retry a plain validation or authorization failure', () => {
    expect(isRecoverableError(new Error('Invalid email or password'))).toBe(false);
    expect(isRecoverableError({ code: '403' })).toBe(false);
  });
});

describe('isQuotaExceededError and isPaymentTimeoutError', () => {
  it('recognises quota errors by code or by message', () => {
    expect(isQuotaExceededError({ code: 'QUOTA_EXCEEDED' })).toBe(true);
    expect(isQuotaExceededError(new Error('Student limit reached'))).toBe(true);
    expect(isQuotaExceededError(new Error('Saved'))).toBe(false);
  });

  it('recognises payment timeouts only when both payment and timeout are present, or by code', () => {
    expect(isPaymentTimeoutError(new Error('payment request timeout'))).toBe(true);
    expect(isPaymentTimeoutError({ code: 'PAYMENT_TIMEOUT' })).toBe(true);
    expect(isPaymentTimeoutError(new Error('request timeout'))).toBe(false);
  });
});

describe('isNetworkFailureError', () => {
  it('detects network failure from the browser offline flag even with an unrelated message', () => {
    setOnLine(false);
    expect(isNetworkFailureError(new Error('Something odd'))).toBe(true);
  });

  it('detects network failure from a transport error code while online', () => {
    setOnLine(true);
    expect(isNetworkFailureError({ code: 'ECONNREFUSED' })).toBe(true);
    expect(isNetworkFailureError(new Error('Saved'))).toBe(false);
  });
});
