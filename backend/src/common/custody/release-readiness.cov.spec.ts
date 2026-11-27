import {
  readinessDefinitionDefects,
  readinessLabel,
  type ReadinessDefinition,
} from './release-readiness.policy';

const def = (over: Partial<ReadinessDefinition> = {}): ReadinessDefinition => ({
  profileId: 'p',
  artifactDigest: 'sha256:' + 'a'.repeat(64),
  journeys: [
    {
      id: 'j1',
      sloLatencyP95Ms: 100,
      sloAvailabilityPct: 99,
      dashboard: 'd',
      alert: 'a',
      owner: 'o',
    },
  ],
  capacity: 'c',
  redaction: 'r',
  rtoMinutes: null,
  rpoMinutes: null,
  canaryProcedure: 'c',
  abortThresholds: 'a',
  rollbackProcedure: 'r',
  observationWindowHours: 24,
  ...over,
});

describe('readiness definition coverage gaps', () => {
  it('flags a non-positive latency SLO', () => {
    const j = { ...def().journeys[0], sloLatencyP95Ms: 0 };
    expect(readinessDefinitionDefects(def({ journeys: [j] }))).toContain(
      'journey:j1:sloLatencyP95Ms',
    );
  });
  it('flags non-positive RTO and RPO when stated', () => {
    const d = readinessDefinitionDefects(
      def({ rtoMinutes: 0, rpoMinutes: -1 }),
    );
    expect(d).toEqual(expect.arrayContaining(['rtoMinutes', 'rpoMinutes']));
  });
  it('prefixes definition defects in the label and is not release ready', () => {
    const r = readinessLabel(def({ rtoMinutes: 0 }), []);
    expect(r.label).toBe('NOT_RELEASE_READY');
    expect(r.missing).toContain('definition:rtoMinutes');
  });
});
