import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_THROTTLE_RETRY_MS,
  retryAfterHeaderOf,
  retryOnceWhenThrottled,
  throttleRetryDelayMs,
} from '@/lib/api/throttle-retry';

/**
 * The backend throttler names `Retry-After` per tier, so a short-tier refusal
 * carries `Retry-After-short` (backend/src/common/guards/throttler-tiers.
 * helper.ts). A client that only read the plain header silently substituted
 * its own wait for the seconds the server stated.
 */
describe('throttle retry waits', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  function throttled(headers: unknown, status = 429): Error {
    return Object.assign(new Error(`Request failed with status code ${status}`), {
      response: { status, headers },
    });
  }

  it('honours the short tier header in lowercase (axios) form', () => {
    expect(throttleRetryDelayMs(throttled({ 'retry-after-short': '1' }))).toBe(1000);
  });

  it('honours the short tier header in the server casing (fetch Headers)', () => {
    expect(retryAfterHeaderOf(new Headers({ 'Retry-After-short': '2' }))).toBe('2');
    expect(throttleRetryDelayMs(throttled(new Headers({ 'Retry-After-short': '2' })))).toBe(2000);
  });

  it('still honours a plain Retry-After and the other tier names', () => {
    expect(throttleRetryDelayMs(throttled({ 'retry-after': '3' }))).toBe(3000);
    expect(throttleRetryDelayMs(throttled({ 'retry-after-medium': '2' }))).toBe(2000);
  });

  it('falls back to one short window when the 429 states no usable wait', () => {
    expect(throttleRetryDelayMs(throttled({}))).toBe(DEFAULT_THROTTLE_RETRY_MS);
    expect(throttleRetryDelayMs(throttled({ 'retry-after-short': '  ' }))).toBe(
      DEFAULT_THROTTLE_RETRY_MS,
    );
  });

  it('does not retry a wait longer than the short window, nor a non-429', () => {
    expect(throttleRetryDelayMs(throttled({ 'retry-after-long': '60' }))).toBeNull();
    expect(throttleRetryDelayMs(throttled({}, 500))).toBeNull();
    expect(throttleRetryDelayMs(new Error('network down'))).toBeNull();
  });

  it('retries the same call exactly once, after the stated wait', async () => {
    vi.useFakeTimers();
    const load = vi
      .fn()
      .mockRejectedValueOnce(throttled({ 'retry-after-short': '1' }))
      .mockResolvedValueOnce('saved');

    const result = retryOnceWhenThrottled(load);
    await vi.advanceTimersByTimeAsync(999);
    expect(load).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    await expect(result).resolves.toBe('saved');
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('surfaces a second refusal instead of looping', async () => {
    vi.useFakeTimers();
    const load = vi.fn().mockRejectedValue(throttled({ 'retry-after-short': '1' }));

    const outcome = expect(retryOnceWhenThrottled(load)).rejects.toMatchObject({
      response: { status: 429 },
    });
    await vi.advanceTimersByTimeAsync(1000);
    await outcome;
    expect(load).toHaveBeenCalledTimes(2);
  });
});
