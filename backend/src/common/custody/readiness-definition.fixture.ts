/** Test fixture: a complete readiness definition (feature 26 FR-024/025). */
import { ReadinessDefinition } from './release-readiness.policy';

export const completeDefinition = (): ReadinessDefinition => ({
  profileId: 'FIRST_SCHOOL_PORTAL_V1',
  artifactDigest: `sha256:${'a'.repeat(64)}`,
  journeys: [
    {
      id: 'attendance.mark',
      sloLatencyP95Ms: 400,
      sloAvailabilityPct: 99.5,
      dashboard: 'ops/attendance',
      alert: 'attendance-p95',
      owner: 'ops',
    },
  ],
  capacity: 'measured staging capacity',
  redaction: 'no identifiers in labels',
  rtoMinutes: null,
  rpoMinutes: null,
  canaryProcedure: 'one school canary',
  abortThresholds: 'error rate > budget',
  rollbackProcedure: 'redeploy previous digest',
  observationWindowHours: 72,
});
