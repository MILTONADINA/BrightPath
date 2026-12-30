import { readinessDefinitionDefects } from './release-readiness.policy';
import { completeDefinition } from './readiness-definition.fixture';

describe('FR-024 machine-readable readiness definition', () => {
  it('a complete definition has no defects (RTO/RPO may be honestly absent)', () => {
    expect(readinessDefinitionDefects(completeDefinition())).toEqual([]);
  });

  it('requires an exact artifact digest', () => {
    expect(
      readinessDefinitionDefects({
        ...completeDefinition(),
        artifactDigest: 'latest',
      }),
    ).toContain('artifactDigest');
  });

  it('requires journeys with SLOs, dashboards, alerts and owners', () => {
    const d = completeDefinition();
    expect(readinessDefinitionDefects({ ...d, journeys: [] })).toContain(
      'journeys',
    );
    expect(
      readinessDefinitionDefects({
        ...d,
        journeys: [{ ...d.journeys[0], alert: '' }],
      }),
    ).toContain('journey:attendance.mark:alert');
    expect(
      readinessDefinitionDefects({
        ...d,
        journeys: [{ ...d.journeys[0], sloAvailabilityPct: 120 }],
      }),
    ).toContain('journey:attendance.mark:sloAvailabilityPct');
  });

  it('requires canary, abort, rollback and an observation window', () => {
    const d = completeDefinition();
    expect(readinessDefinitionDefects({ ...d, canaryProcedure: '' })).toContain(
      'canaryProcedure',
    );
    expect(
      readinessDefinitionDefects({ ...d, abortThresholds: ' ' }),
    ).toContain('abortThresholds');
    expect(
      readinessDefinitionDefects({ ...d, observationWindowHours: 0 }),
    ).toContain('observationWindowHours');
  });
});
