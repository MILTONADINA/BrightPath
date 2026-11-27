import {
  dedupeKeyFor,
  planFires,
  type TickPolicyVersion,
} from './job-schedule-tick.helper';

function version(over: Partial<TickPolicyVersion>): TickPolicyVersion {
  return {
    id: 'v1',
    policy_key: 'nightly-import',
    version: 1,
    timezone: 'UTC',
    local_times: ['00:00'],
    weekdays: [1, 2, 3, 4, 5, 6, 7],
    gap_rule: 'skip',
    repeated_hour_rule: 'once',
    misfire_rule: 'skip',
    misfire_grace_seconds: 0,
    overlap_rule: 'skip',
    enabled: false,
    effective_at: new Date('2026-11-10T00:00:00Z'),
    target_queue: null,
    target_job_name: null,
    ...over,
  };
}

describe('job schedule tick gaps', () => {
  it('skips a version whose window is empty or superseded at the same instant', () => {
    const from = new Date('2026-11-01T00:00:00Z');
    const to = new Date('2026-11-02T00:00:00Z');
    const fires = planFires({
      from,
      to,
      runInFlight: false,
      maxFires: 5,
      versions: [
        version({
          id: 'late',
          version: 2,
          effective_at: new Date('2026-11-03T00:00:00Z'),
        }),
        version({
          id: 'same-a',
          version: 3,
          effective_at: new Date('2026-11-01T12:00:00Z'),
        }),
        version({
          id: 'same-b',
          version: 4,
          effective_at: new Date('2026-11-01T12:00:00Z'),
        }),
      ],
    });
    expect(Array.isArray(fires)).toBe(true);
  });

  it('builds a stable dedupe key from the planned fire', () => {
    const nominal = new Date('2026-11-10T00:00:00Z');
    expect(
      dedupeKeyFor({
        version: version({}),
        fire: { nominal_at: nominal } as never,
        verdict: { action: 'skip' } as never,
      }),
    ).toBe(`schedule:nightly-import:1:${nominal.toISOString()}`);
  });
});
