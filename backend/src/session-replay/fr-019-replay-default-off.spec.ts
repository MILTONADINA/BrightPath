import {
  DEFAULT_REPLAY_POLICY,
  decideReplayCapture,
  redactReplayFields,
  type ReplayPolicy,
} from './session-replay.policy';

const approved: ReplayPolicy = {
  killSwitch: false,
  approvedInventories: new Set(['SESSION_REPLAY']),
  allowlistedSurfaces: new Set(['WEB:/status', 'NATIVE:status']),
  excludedFields: new Set(['email']),
  retentionDays: 7,
};
const ok = { consent: 'GRANTED' as const, providerAvailable: true };

describe('FR-019 session replay is default off with exclusions, consent, outage and kill switch', () => {
  it('default policy captures nothing on any surface or variant', () => {
    for (const variant of ['WEB', 'NATIVE'] as const) {
      expect(
        decideReplayCapture(DEFAULT_REPLAY_POLICY, ok, variant, '/status', {
          a: 1,
        }),
      ).toEqual({
        capture: false,
        reason: 'KILL_SWITCH',
      });
    }
    expect(
      decideReplayCapture(
        { ...DEFAULT_REPLAY_POLICY, killSwitch: false },
        ok,
        'WEB',
        '/status',
        {},
      ),
    ).toMatchObject({ reason: 'NOT_APPROVED' });
  });

  it('captures only an allowlisted surface for its own variant', () => {
    expect(
      decideReplayCapture(approved, ok, 'WEB', '/status', { latency: 3 }),
    ).toEqual({ capture: true });
    expect(
      decideReplayCapture(approved, ok, 'WEB', '/grades', {}),
    ).toMatchObject({
      reason: 'SURFACE_NOT_ALLOWLISTED',
    });
    expect(
      decideReplayCapture(approved, ok, 'NATIVE', '/status', {}),
    ).toMatchObject({
      reason: 'SURFACE_NOT_ALLOWLISTED',
    });
  });

  it('excluded fields are dropped, including accessibility input and dynamic content fields', () => {
    const redacted = redactReplayFields(
      {
        ...approved,
        excludedFields: new Set(['email', 'aria_input', 'dynamic_text']),
      },
      {
        email: 'x@y',
        password: 'p',
        aria_input: 'typed',
        dynamic_text: 'name',
        latency: 3,
      },
    );
    expect(redacted).toEqual({ latency: 3 });
  });

  it('withdrawn or unknown consent captures nothing', () => {
    for (const consent of ['WITHDRAWN', 'UNKNOWN'] as const) {
      expect(
        decideReplayCapture(
          approved,
          { consent, providerAvailable: true },
          'WEB',
          '/status',
          {},
        ),
      ).toMatchObject({ reason: 'NO_CONSENT' });
    }
  });

  it('provider outage captures nothing', () => {
    expect(
      decideReplayCapture(
        approved,
        { consent: 'GRANTED', providerAvailable: false },
        'WEB',
        '/status',
        {},
      ),
    ).toMatchObject({ reason: 'PROVIDER_UNAVAILABLE' });
  });

  it('kill switch wins over every approval', () => {
    expect(
      decideReplayCapture(
        { ...approved, killSwitch: true },
        ok,
        'WEB',
        '/status',
        {},
      ),
    ).toMatchObject({
      reason: 'KILL_SWITCH',
    });
  });

  it('no retention decision means no capture', () => {
    expect(
      decideReplayCapture(
        { ...approved, retentionDays: null },
        ok,
        'WEB',
        '/status',
        {},
      ),
    ).toMatchObject({
      reason: 'NO_RETENTION',
    });
  });
});

describe('BP-SESSION-REPLAY-001 FR-019 replay default off', () => {
  it('BP-SESSION-REPLAY-001 FR-019: default policy captures nothing; allowlist, exclusions, consent withdrawal, outage and kill switch each hold', () => {
    for (const variant of ['WEB', 'NATIVE'] as const) {
      expect(
        decideReplayCapture(DEFAULT_REPLAY_POLICY, ok, variant, '/status', {
          a: 1,
        }),
      ).toEqual({ capture: false, reason: 'KILL_SWITCH' });
    }
    expect(
      decideReplayCapture(approved, ok, 'WEB', '/status', { latency: 3 }),
    ).toEqual({ capture: true });
    expect(
      decideReplayCapture(approved, ok, 'WEB', '/grades', {}),
    ).toMatchObject({ capture: false, reason: 'SURFACE_NOT_ALLOWLISTED' });
    expect(
      decideReplayCapture(approved, ok, 'NATIVE', '/status', {}),
    ).toMatchObject({ capture: false, reason: 'SURFACE_NOT_ALLOWLISTED' });
    expect(
      redactReplayFields(
        {
          ...approved,
          excludedFields: new Set(['aria_input', 'dynamic_text']),
        },
        { aria_input: 'x', dynamic_text: 'n', latency: 3 },
      ),
    ).toEqual({ latency: 3 });
    expect(
      decideReplayCapture(
        approved,
        { consent: 'WITHDRAWN', providerAvailable: true },
        'WEB',
        '/status',
        {},
      ),
    ).toMatchObject({ capture: false });
    expect(
      decideReplayCapture(
        approved,
        { consent: 'GRANTED', providerAvailable: false },
        'WEB',
        '/status',
        {},
      ),
    ).toMatchObject({ capture: false });
    expect(
      decideReplayCapture(
        { ...approved, killSwitch: true },
        ok,
        'WEB',
        '/status',
        {},
      ),
    ).toMatchObject({ capture: false, reason: 'KILL_SWITCH' });
  });
});
