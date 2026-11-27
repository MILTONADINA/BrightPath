import { TelemetrySignalHealthController } from './telemetry-signal-health.controller';

describe('TelemetrySignalHealthController', () => {
  it('maps each snapshot view to a detached DTO using the current time', () => {
    const missingFields = ['owner'];
    const health = {
      state: 'MISSING' as const,
      lastSeenAt: null,
      owner: null,
      runbook: null,
    };
    const slo = {
      state: 'UNKNOWN' as const,
      reason: 'SIGNAL_MISSING' as const,
    };
    const snapshot = jest
      .fn()
      .mockReturnValue([
        {
          signal: 's1',
          journey: 'j',
          inventory: 'INCOMPLETE',
          missingFields,
          health,
          slo,
          extra: 'dropped',
        },
      ]);
    const before = Date.now();
    const out = new TelemetrySignalHealthController({
      snapshot,
    } as never).getHealth();
    expect(snapshot.mock.calls[0][0]).toBeInstanceOf(Date);
    expect(snapshot.mock.calls[0][0].getTime()).toBeGreaterThanOrEqual(before);
    expect(out).toEqual([
      {
        signal: 's1',
        journey: 'j',
        inventory: 'INCOMPLETE',
        missingFields: ['owner'],
        health,
        slo,
      },
    ]);
    expect(out[0].missingFields).not.toBe(missingFields);
    expect(out[0].health).not.toBe(health);
    expect(out[0]).not.toHaveProperty('extra');
  });

  it('returns an empty list for an empty inventory', () => {
    expect(
      new TelemetrySignalHealthController({
        snapshot: () => [],
      } as never).getHealth(),
    ).toEqual([]);
  });
});
