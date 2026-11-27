import { evaluateJourneyMeasurement } from './graph-lms-offline-evidence-policy-helper';

const cohort = {
  deviceModel: 'low-end',
  maxDeviceRamMb: 2048,
  networkProfile: '2g',
  maxDownlinkKbps: 100,
  minRttMs: 300,
};
const thresholds = {
  version: 't1',
  maxBytes: 1000,
  maxLatencyMs: 5000,
  maxMemoryMb: 200,
  maxBatteryPct: 5,
  degradationRef: 'degrade.key',
};
const evidence = (over = {}) => ({
  journey: 'j1',
  artifactHash: 'h1',
  deviceModel: 'low-end',
  deviceRamMb: 2048,
  networkProfile: '2g',
  downlinkKbps: 50,
  rttMs: 400,
  bytes: 10,
  latencyMs: 10,
  memoryMb: 10,
  batteryPct: 1,
  accessibilityMode: true,
  thresholdsVersion: 't1',
  ...over,
});
const run = (over: Record<string, unknown> = {}) =>
  evaluateJourneyMeasurement({
    journey: 'j1',
    artifactHash: 'h1',
    cohort,
    thresholds,
    evidence: [evidence()],
    ...over,
  } as never);

describe('LMS offline journey measurement coverage gaps', () => {
  it('verifies a compliant on-cohort record', () => {
    expect(run()).toEqual({ verified: true });
  });

  it('fails when the profile names no cohort and no evidence exists for the journey', () => {
    const r = run({ cohort: null, evidence: [] });
    expect(r).toMatchObject({ verified: false });
    expect((r as { failures: string[] }).failures).toEqual([
      'cohort_undeclared',
      'no_evidence',
    ]);
  });

  it('fails a record taken against stale thresholds and reports the breach', () => {
    const r = run({
      evidence: [evidence({ thresholdsVersion: 'old', bytes: 5000 })],
    }) as {
      failures: string[];
      breachSignal: boolean;
      degradationRef: string;
    };
    expect(r.failures).toEqual(
      expect.arrayContaining(['thresholds_version_mismatch', 'budget_breach']),
    );
    expect(r.breachSignal).toBe(true);
    expect(r.degradationRef).toBe('degrade.key');
  });
});
