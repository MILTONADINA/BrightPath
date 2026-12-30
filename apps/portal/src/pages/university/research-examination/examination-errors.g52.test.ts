/**
 * G5.2 / INV-VERIFY-191: a research examination save with no answer, a 408 or
 * any 5xx has an unknown outcome, so it is "indeterminate" and the same intent
 * is retried; a coded 4xx is a definite refusal that releases the intent.
 */
import { describe, expect, it } from 'vitest';
import { mustRetrySameIntent, toExaminationFailure } from './examination-errors';

const answered = (status: number, data: unknown = {}) =>
  Object.assign(new Error('answered'), { response: { status, data } });

describe('research examination save outcome (INV-VERIFY-191)', () => {
  it.each([
    ['a network error (no answer)', Object.assign(new Error('Network Error'), { code: 'ERR_NETWORK' })],
    ['a 408 request timeout', answered(408)],
    ['a coded 408 request timeout', answered(408, { error: { code: 'REQUEST_TIMEOUT' } })],
    ['a 500', answered(500)],
    ['a 502 from the gateway', answered(502, '<html>')],
    ['a 504 gateway timeout', answered(504)],
  ])('%s is indeterminate and keeps the intent', (_label, error) => {
    const failure = toExaminationFailure(error);
    expect(failure.kind).toBe('indeterminate');
    expect(failure.message).toMatch(/Retry sends the same request/);
    expect(mustRetrySameIntent(failure)).toBe(true);
  });

  it('a 400 refusal releases the intent', () => {
    const failure = toExaminationFailure(answered(400, { error: { code: 'VALIDATION_ERROR' } }));
    expect(failure.kind).toBe('refused');
    expect(mustRetrySameIntent(failure)).toBe(false);
  });
});
