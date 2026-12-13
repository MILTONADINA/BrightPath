// Feature 05 FR-013 (features/feature-05-auth-ceremonies.md): "3 verifications per 900 s".
// The per-identifier verify budget in spendVerificationAttempt must take exactly those values:
// a looser budget fails here, a stricter one is kept by the owner's rule (never loosened).
import { RateLimitService } from '../cache/rate-limit.service';
import {
  spendVerificationAttempt,
  VERIFY_MAX_ATTEMPTS,
  VERIFY_WINDOW_SEC,
} from './auth-verification-challenge.helper';

const IDENTIFIER = 'a@b.com';

/** Counting limiter with the real allow/refuse rule: allowed while the count is within max. */
function harness() {
  const hits = new Map<string, number>();
  const calls: Array<{ key: string; max: number; windowSec: number }> = [];
  const rateLimit = Object.assign(Object.create(RateLimitService.prototype), {
    check: jest.fn((key: string, max: number, windowSec: number) => {
      calls.push({ key, max, windowSec });
      const current = (hits.get(key) ?? 0) + 1;
      hits.set(key, current);
      return Promise.resolve({
        allowed: current <= max,
        current,
        remaining: Math.max(0, max - current),
      });
    }),
  });
  return { rateLimit, calls };
}

describe('email verification verify budget (feature 05, FR-013)', () => {
  it('SEC-091 shares matched verification attempts across tagged challenges without changing their handles', async () => {
    const { rateLimit, calls } = harness();
    const results: boolean[] = [];
    for (const [i, address] of [
      'a+1@x.test',
      'a+2@x.test',
      'A+3@X.TEST',
      'a@x.test',
    ].entries()) {
      results.push(
        (
          await spendVerificationAttempt(
            rateLimit,
            `email-verify:${address}`,
            `challenge-${i}`,
            true,
          )
        ).allowed,
      );
    }
    expect(results).toEqual([true, true, true, false]);
    expect(calls.filter((c) => c.key.includes('attempt-identifier:'))).toEqual(
      Array.from({ length: 4 }, () => ({
        key: 'email-verify-attempt-identifier:email-verify:a@x.test',
        max: 3,
        windowSec: 900,
      })),
    );
  });

  it('takes the FR-013 values: 3 verifications per 900 s', () => {
    expect(VERIFY_MAX_ATTEMPTS).toBe(3);
    expect(VERIFY_WINDOW_SEC).toBe(900);
  });

  it('refuses the fourth matched verification for one identifier inside the window, across challenges', async () => {
    const { rateLimit, calls } = harness();
    const results: boolean[] = [];
    for (const challengeId of ['c-1', 'c-2', 'c-3', 'c-4']) {
      const outcome = await spendVerificationAttempt(
        rateLimit,
        IDENTIFIER,
        challengeId,
        true,
      );
      results.push(outcome.allowed);
    }
    expect(results).toEqual([true, true, true, false]);
    const identifierCalls = calls.filter((c) =>
      c.key.startsWith('email-verify-attempt-identifier:'),
    );
    expect(identifierCalls.length).toBe(4);
    expect(
      identifierCalls.every((c) => c.max === 3 && c.windowSec === 900),
    ).toBe(true);
  });
});
