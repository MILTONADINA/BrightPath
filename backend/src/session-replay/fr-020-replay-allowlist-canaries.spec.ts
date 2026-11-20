import {
  containsSensitiveCanary,
  decideReplayCapture,
  DEFAULT_REPLAY_POLICY,
  inventoryEnabled,
  type ReplayPolicy,
} from './session-replay.policy';
import { SessionReplayQueue } from './session-replay.queue';

const approved: ReplayPolicy = {
  killSwitch: false,
  approvedInventories: new Set(['SESSION_REPLAY']),
  allowlistedSurfaces: new Set(['WEB:/status']),
  excludedFields: new Set(),
  retentionDays: 7,
};
const ok = { consent: 'GRANTED' as const, providerAvailable: true };

describe('FR-020 replay captures only an allowlisted surface under its own inventory', () => {
  it('approving operational latency counters does not enable crash payloads or replay', () => {
    const counters: ReplayPolicy = {
      ...DEFAULT_REPLAY_POLICY,
      killSwitch: false,
      approvedInventories: new Set(['OPERATIONAL_COUNTERS']),
    };
    expect(inventoryEnabled(counters, 'OPERATIONAL_COUNTERS')).toBe(true);
    expect(inventoryEnabled(counters, 'CRASH_DIAGNOSTICS', true)).toBe(false);
    expect(inventoryEnabled(counters, 'SESSION_REPLAY')).toBe(false);
    expect(
      decideReplayCapture(counters, ok, 'WEB', '/status', {}),
    ).toMatchObject({ capture: false });
  });

  it('crash diagnostics need their own approval and the seeded-canary scrub proof', () => {
    const crash: ReplayPolicy = {
      ...approved,
      approvedInventories: new Set(['CRASH_DIAGNOSTICS']),
    };
    expect(inventoryEnabled(crash, 'CRASH_DIAGNOSTICS', false)).toBe(false);
    expect(inventoryEnabled(crash, 'CRASH_DIAGNOSTICS', true)).toBe(true);
  });

  it.each([
    ['grade', { grade: 'A-' }],
    ['grade text', 'student grade: 87'],
    ['health', { note: 'diagnosis: asthma' }],
    ['health field', { allergy: 'peanut' }],
    ['device fingerprint', { device_fingerprint: 'abc' }],
    ['source map', '//# sourceMappingURL=main.js.map'],
    [
      'provider jwt',
      [
        'ey',
        'JhbGciOiJIUzI1NiJ9',
        '.',
        'ey',
        'JzdWIiOiIxMjM0NTY3ODkwIn0',
        '.',
        'c2lnbmF0dXJlLXZhbHVl',
      ].join(''),
    ],
    ['session cookie', 'Cookie: __Host-bp_session=abc'],
  ])('%s canary in a replay payload is denied', (_label, payload) => {
    expect(containsSensitiveCanary(payload)).toBe(true);
    expect(
      decideReplayCapture(approved, ok, 'WEB', '/status', payload),
    ).toMatchObject({
      capture: false,
      reason: 'SENSITIVE_CANARY',
    });
  });

  it('a known withdrawal stops queued replay immediately', () => {
    const queue = new SessionReplayQueue(approved, ok);
    expect(
      queue.enqueue({
        variant: 'WEB',
        surface: '/status',
        record: { latency: 1 },
      }),
    ).toBe(true);
    expect(queue.size).toBe(1);
    queue.withdraw();
    expect(queue.size).toBe(0);
    expect(
      queue.enqueue({
        variant: 'WEB',
        surface: '/status',
        record: { latency: 2 },
      }),
    ).toBe(false);
    expect(queue.drain()).toEqual([]);
  });

  it('the kill switch drops queued replay and later events', () => {
    const queue = new SessionReplayQueue(approved, ok);
    queue.enqueue({
      variant: 'WEB',
      surface: '/status',
      record: { latency: 1 },
    });
    queue.kill();
    expect(queue.drain()).toEqual([]);
    expect(
      queue.enqueue({ variant: 'WEB', surface: '/status', record: {} }),
    ).toBe(false);
  });

  it('a provider outage at drain time sends nothing', () => {
    const queue = new SessionReplayQueue(approved, ok);
    queue.enqueue({
      variant: 'WEB',
      surface: '/status',
      record: { latency: 1 },
    });
    queue.setProviderAvailable(false);
    expect(queue.drain()).toEqual([]);
  });

  it('excluded fields are removed before a record is queued', () => {
    const queue = new SessionReplayQueue(approved, ok);
    expect(
      queue.enqueue({
        variant: 'WEB',
        surface: '/status',
        record: { latency: 1, password: 'x' },
      }),
    ).toBe(true);
    expect(queue.drain()).toEqual([
      { variant: 'WEB', surface: '/status', record: { latency: 1 } },
    ]);
  });
});

describe('BP-SESSION-REPLAY-CAPTURE-001 FR-020 replay allowlist and canaries', () => {
  it('BP-SESSION-REPLAY-CAPTURE-001 FR-020: counters never enable replay, canaries are denied and withdrawal stops queued replay', () => {
    const counters: ReplayPolicy = {
      ...DEFAULT_REPLAY_POLICY,
      killSwitch: false,
      approvedInventories: new Set(['OPERATIONAL_COUNTERS']),
    };
    expect(inventoryEnabled(counters, 'OPERATIONAL_COUNTERS')).toBe(true);
    expect(inventoryEnabled(counters, 'CRASH_DIAGNOSTICS', true)).toBe(false);
    expect(inventoryEnabled(counters, 'SESSION_REPLAY')).toBe(false);
    for (const payload of [
      { grade: 'A-' },
      { note: 'diagnosis: asthma' },
      { device_fingerprint: 'abc' },
      '//# sourceMappingURL=main.js.map',
    ]) {
      expect(
        decideReplayCapture(approved, ok, 'WEB', '/status', payload),
      ).toMatchObject({ capture: false, reason: 'SENSITIVE_CANARY' });
    }
    const queue = new SessionReplayQueue(approved, ok);
    expect(
      queue.enqueue({
        variant: 'WEB',
        surface: '/status',
        record: { latency: 1 },
      }),
    ).toBe(true);
    expect(queue.size).toBe(1);
    queue.withdraw();
    expect(queue.size).toBe(0);
    expect(
      queue.enqueue({
        variant: 'WEB',
        surface: '/status',
        record: { latency: 2 },
      }),
    ).toBe(false);
    expect(queue.drain()).toEqual([]);
  });
});
