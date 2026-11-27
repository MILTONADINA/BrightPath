import {
  evaluateUserSuccessClaim,
  indeterminatePaymentAlert,
  providerOutageAlert,
} from './ops-alert.policy';
import type { ReadinessDefinition } from './release-readiness.policy';

describe('ops-alert coverage gaps', () => {
  it('raises no provider outage alert below the failure threshold', () => {
    expect(
      providerOutageAlert('PAYMENT' as never, 'TIMEOUT' as never, 1, 3, {}),
    ).toBeNull();
  });
  it('raises no indeterminate-payment alert before the age threshold', () => {
    expect(
      indeterminatePaymentAlert('PRODUCTION' as never, 10, 60, {}),
    ).toBeNull();
  });
  it('rejects a user-success claim for a different artifact on a profile without journeys', () => {
    const definition = {
      artifactDigest: 'sha256:' + 'a'.repeat(64),
      journeys: [],
      observationWindowHours: 24,
    } as unknown as ReadinessDefinition;
    const r = evaluateUserSuccessClaim(
      {
        artifactDigest: 'sha256:' + 'b'.repeat(64),
        environment: 'STAGING',
        componentTestsGreen: true,
        deployedJourneySynthetics: [],
        approvedOutcomeSignals: [],
        rollbackRehearsalReceiptId: null,
        observationWindowCompletedHours: 0,
      },
      definition,
    );
    expect(r.accepted).toBe(false);
    expect(r.supportedEnvironment).toBeNull();
    expect(r.defects).toEqual(
      expect.arrayContaining(['ARTIFACT_MISMATCH', 'NO_JOURNEYS']),
    );
  });
});
