/**
 * FR-012 (INV-CONC-001, INV-CONC-002, INV-CONC-008) — every boarding mutation
 * carries one intent_id and one Idempotency-Key per user attempt; a lost
 * response keeps them for a same-intent retry; a definitive answer ends the
 * attempt; errors are discriminated by code, never by HTTP status.
 */

import { describe, expect, it } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import {
  boardingErrorCode,
  boundedLimit,
  classifyBoardingError,
  intentConfig,
  newIntent,
  toBoardingPage,
} from '@/lib/api/boarding/intent';
import { useIntentAttempt } from '@/components/boarding/transitions/useIntentAttempt';
import { apiError, lostResponse } from './transition-test-utils';

describe('BPA-BOARDING D4 FR-012', () => {
  it('FR-012: a new intent has a distinct intent id and idempotency key, sent as the header', () => {
    const intent = newIntent();
    expect(intent.intentId).not.toBe(intent.idempotencyKey);
    expect(intentConfig(intent)).toEqual({ headers: { 'Idempotency-Key': intent.idempotencyKey } });
    expect(newIntent().intentId).not.toBe(intent.intentId);
  });

  it('FR-012: an attempt keeps its intent across a not-confirmed retry', () => {
    const { result } = renderHook(() => useIntentAttempt());
    const first = result.current.take();
    act(() => {
      result.current.fail(lostResponse());
    });
    expect(result.current.locked).toBe(true);
    expect(result.current.take()).toBe(first);
  });

  it('FR-012: a definitive refusal or a success ends the attempt', () => {
    const { result } = renderHook(() => useIntentAttempt());
    const first = result.current.take();
    act(() => {
      result.current.fail(apiError(409, 'STALE_VERSION'));
    });
    expect(result.current.locked).toBe(false);
    const second = result.current.take();
    expect(second).not.toBe(first);
    act(() => result.current.succeed());
    expect(result.current.take()).not.toBe(second);
  });

  it('FR-012: errors are classified by code, not by status', () => {
    expect(classifyBoardingError(lostResponse())).toEqual({ kind: 'not_confirmed', code: null });
    expect(classifyBoardingError(apiError(409, 'CUSTODY_CHANGED'))).toEqual({ kind: 'refused', code: 'CUSTODY_CHANGED' });
    // Same 409 status, different meaning: decided by the code.
    expect(classifyBoardingError(apiError(409, 'IDEMPOTENCY_OUTCOME_INDETERMINATE')).kind).toBe('indeterminate');
    expect(classifyBoardingError(apiError(409, 'CONFLICT')).kind).toBe('not_confirmed');
    expect(classifyBoardingError(apiError(503, 'IDEMPOTENCY_STORAGE_UNAVAILABLE')).kind).toBe('not_confirmed');
    expect(classifyBoardingError(apiError(503, 'RELEASE_AUTHORITY_UNAVAILABLE')).kind).toBe('unavailable');
    expect(classifyBoardingError(apiError(403, 'FORBIDDEN')).kind).toBe('denied');
    expect(classifyBoardingError(apiError(404, 'NOT_FOUND')).kind).toBe('denied');
    // A 403 that is a domain refusal stays a refusal.
    expect(classifyBoardingError(apiError(403, 'CONFLICTED_REVIEWER')).kind).toBe('refused');
  });

  it('FR-012: the code is read from the flat or the canonical envelope', () => {
    expect(boardingErrorCode({ response: { data: { code: 'DISPUTED' } } })).toBe('DISPUTED');
    expect(boardingErrorCode({ response: { data: { error: { code: 'DISPUTED' } } } })).toBe('DISPUTED');
    expect(boardingErrorCode({ response: { data: 'text' } })).toBeNull();
  });

  it('FR-012: list pages are bounded to 100 and read the keyset cursor', () => {
    expect(boundedLimit(1000)).toBe(100);
    expect(boundedLimit(0)).toBe(1);
    expect(boundedLimit()).toBe(100);
    expect(toBoardingPage({ success: true, data: [{ id: 'a' }], meta: { nextCursor: 'c' } })).toEqual({
      rows: [{ id: 'a' }],
      nextCursor: 'c',
    });
    expect(toBoardingPage([{ id: 'b' }])).toEqual({ rows: [{ id: 'b' }], nextCursor: null });
  });
});
