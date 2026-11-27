import { fullJitterMs, nextRunAfter, retryCeilingMs } from './job-backoff';
import { JOB_OPERATION_POLICIES, nextAttemptAt } from './job-operation-policy';
import { emailBackoffDelayMs } from '../communication/email/email-retry.util';
import { QUEUE_NAMES } from './queue.constants';

// SCALE-4 (INV-SCALE-003): retry delays are full jitter over the declared
// ceiling, so jobs that failed together (a provider outage) do not retry as
// one synchronized burst.

function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) % 2 ** 31;
    return s / 2 ** 31;
  };
}

describe('SCALE-4 job retry full jitter (INV-SCALE-003)', () => {
  it('SCALE-4-jitter-bounds: every delay lies in [0, ceiling)', () => {
    const r = seeded(7);
    for (let n = 1; n <= 6; n += 1) {
      const ceiling = retryCeilingMs(QUEUE_NAMES.EMAIL, n);
      for (let i = 0; i < 200; i += 1) {
        const d = fullJitterMs(ceiling, r);
        expect(d).toBeGreaterThanOrEqual(0);
        expect(d).toBeLessThan(ceiling);
      }
    }
    expect(fullJitterMs(0)).toBe(0);
    expect(fullJitterMs(1000, () => Number.NaN)).toBe(1000);
  });

  it('SCALE-4-jitter-spread: 100 jobs failing at the same instant do not share a retry time', () => {
    const now = new Date('2026-11-18T00:00:00Z');
    const r = seeded(42);
    const durable = new Set(
      Array.from({ length: 100 }, () =>
        nextAttemptAt(JOB_OPERATION_POLICIES.email, 3, now, r).getTime(),
      ),
    );
    expect(durable.size).toBeGreaterThan(90);
    jest.spyOn(Date, 'now').mockReturnValue(now.getTime());
    const legacy = new Set(
      Array.from({ length: 100 }, () =>
        nextRunAfter(QUEUE_NAMES.SMS, 1, r).getTime(),
      ),
    );
    jest.restoreAllMocks();
    expect(legacy.size).toBeGreaterThan(90);
    const email = new Set(
      Array.from({ length: 100 }, () => emailBackoffDelayMs(4, r)),
    );
    expect(email.size).toBeGreaterThan(90);
  });
});
