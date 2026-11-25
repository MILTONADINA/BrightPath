import {
  CURRENT_HEADER_VERIFICATION_RECEIPT,
  OPS_ALERT_KINDS,
  TARGET_PATH_CLASSES,
  evaluateHeaderVerification,
  evaluateUserSuccessClaim,
  operationalReadinessLabel,
  providerOutageAlert,
  queueDelayAlert,
  restoreCorruptionAlert,
  type AlertRouting,
  type HeaderVerificationReceipt,
} from './ops-alert.policy';
import { completeDefinition } from './readiness-definition.fixture';
import {
  REQUIRED_RECEIPTS,
  readinessDefinitionDefects,
  readinessLabel,
  tlsOwnershipProved,
  type ReleaseReceipt,
} from './release-readiness.policy';
import {
  evaluateRestoreProof,
  type RestoreDrillReceipt,
} from './restore-proof.policy';

/** Credited proofs for BP-OPS-READINESS-001 (one title per row). */
const def = completeDefinition();
const ART = def.artifactDigest;
const dg = (c: string) => `sha256:${c.repeat(64)}`;
const BK = 'bk-credit-1';
const routing = Object.fromEntries(
  OPS_ALERT_KINDS.map((k) => [k, `own-${k}`]),
) as AlertRouting;

const drill = (): RestoreDrillReceipt => ({
  drillId: 'dr-credit',
  artifactDigest: ART,
  requestedBackupId: BK,
  restoredBackupId: BK,
  providerJobSucceeded: true,
  reads: [
    {
      catalogueOperationId: 'students.list',
      authorizedPrincipal: true,
      bypassCredential: false,
      succeeded: true,
    },
  ],
  writes: [
    {
      catalogueOperationId: 'attendance.mark',
      authorizedPrincipal: true,
      bypassCredential: false,
      succeeded: true,
    },
  ],
  counts: [{ countName: 'rows', expected: 4, observed: 4, bound: 50 }],
  digests: {
    schema: { expected: dg('1'), observed: dg('1') },
    openapi: { expected: dg('2'), observed: dg('2') },
    typescriptProjection: { expected: dg('3'), observed: dg('3') },
    dartProjection: { expected: dg('4'), observed: dg('4') },
  },
});
const edge = (
  mutate?: (h: Record<string, string>) => void,
): HeaderVerificationReceipt => ({
  artifactDigest: ART,
  observedVia: 'VERCEL_EDGE',
  observations: TARGET_PATH_CLASSES.map((pathClass) => {
    const headers: Record<string, string> = {
      'cache-control':
        pathClass === 'STATIC' ? 'public, max-age=60' : 'private, no-store',
      'content-security-policy': "default-src 'self'",
      'strict-transport-security': 'max-age=63072000',
    };
    if (pathClass === 'AUTHENTICATED_JSON' && mutate) mutate(headers);
    return { pathClass, headers };
  }),
});
const exp = { allowedCorsOrigin: null, hstsIncludeSubdomainsEvidenced: false };
const receipts = (): ReleaseReceipt[] =>
  REQUIRED_RECEIPTS.filter((k) => k !== 'RESTORE').map((kind) => ({
    kind,
    artifactDigest: ART,
    verified: true,
  }));
const input = (over = {}) => ({
  definition: def,
  receipts: receipts(),
  restore: { drill: drill(), backupId: BK },
  headers: { receipt: edge(), expectations: exp },
  alertRouting: routing,
  ...over,
});

describe('BP-OPS-READINESS-001 operational readiness credited rows', () => {
  it('BP-OPS-READINESS-001 FR-024: a readiness definition needs the exact artifact digest, journey SLOs, procedures and an observation window', () => {
    expect(readinessDefinitionDefects(def)).toEqual([]);
    expect(
      readinessDefinitionDefects({ ...def, artifactDigest: 'latest' }),
    ).toEqual(['artifactDigest']);
    expect(readinessDefinitionDefects({ ...def, journeys: [] })).toContain(
      'journeys',
    );
    expect(
      readinessDefinitionDefects({
        ...def,
        journeys: [{ ...def.journeys[0], owner: '' }],
      }),
    ).toContain('journey:attendance.mark:owner');
    for (const f of [
      'canaryProcedure',
      'abortThresholds',
      'rollbackProcedure',
    ] as const) {
      expect(readinessDefinitionDefects({ ...def, [f]: ' ' })).toContain(f);
    }
    expect(
      readinessDefinitionDefects({ ...def, observationWindowHours: 0 }),
    ).toContain('observationWindowHours');
  });

  it('BP-OPS-READINESS-001 FR-025: without every verified receipt for the exact digest the artifact is not release-ready and a hostname alone is not TLS proof', () => {
    expect(readinessLabel(def, []).label).toBe('NOT_RELEASE_READY');
    const all = receipts().concat({
      kind: 'RESTORE',
      artifactDigest: ART,
      verified: true,
    });
    expect(readinessLabel(def, all)).toEqual({
      label: 'RELEASE_READY',
      missing: [],
    });
    const other = all.map((r) =>
      r.kind === 'LEGAL' ? { ...r, artifactDigest: dg('b') } : r,
    );
    expect(readinessLabel(def, other).missing).toEqual(['receipt:LEGAL']);
    expect(
      tlsOwnershipProved({
        hostnameConfigured: true,
        certificateChainVerified: false,
        ownershipChallengePassed: false,
      }),
    ).toBe(false);
    const claim = evaluateUserSuccessClaim(
      {
        artifactDigest: ART,
        environment: 'STAGING',
        componentTestsGreen: true,
        deployedJourneySynthetics: [],
        approvedOutcomeSignals: [],
        rollbackRehearsalReceiptId: null,
        observationWindowCompletedHours: 0,
      },
      def,
    );
    expect(claim.accepted).toBe(false);
  });

  it('BP-OPS-READINESS-001 FR-026: restore is proved by application reads and writes, alerts are bounded and redacted, and headers need a Vercel edge observation', () => {
    const expected = { artifactDigest: ART, backupId: BK };
    expect(evaluateRestoreProof(drill(), expected)).toMatchObject({
      passed: true,
      defects: [],
    });
    const providerOnly = evaluateRestoreProof(
      { ...drill(), reads: [], writes: [], counts: [] },
      expected,
    );
    expect(providerOnly.passed).toBe(false);
    expect(providerOnly.defects).toEqual(
      expect.arrayContaining([
        'NO_APPLICATION_READ',
        'NO_APPLICATION_WRITE',
        'NO_BOUNDED_COUNT',
      ]),
    );
    const drift = evaluateRestoreProof(
      {
        ...drill(),
        digests: {
          ...drill().digests,
          dartProjection: { expected: dg('4'), observed: dg('5') },
        },
      },
      expected,
    );
    expect(drift.defects).toContain('DART_PROJECTION_DIGEST_MISMATCH');
    expect(restoreCorruptionAlert(drift, routing)?.fields).toEqual({
      defectClass: 'DART_PROJECTION_DIGEST_MISMATCH',
      defectCount: 1,
    });
    expect(queueDelayAlert('outbox', 10, 60, routing)).toBeNull();
    expect(providerOutageAlert('SMS', 'TIMEOUT', 5, 3, routing)?.owner).toBe(
      'own-PROVIDER_OUTAGE',
    );
    expect(evaluateHeaderVerification(edge(), ART, exp).proved).toBe(true);
    expect(
      evaluateHeaderVerification({ ...edge(), observedVia: 'LOCAL' }, ART, exp)
        .defects,
    ).toContain('NOT_OBSERVED_THROUGH_VERCEL');
    expect(
      evaluateHeaderVerification(
        edge((h) => void delete h['cache-control']),
        ART,
        exp,
      ).defects,
    ).toContain('NO_STORE_MISSING:AUTHENTICATED_JSON');
    // No edge receipt exists for the current artifact: header proof stays absent.
    expect(
      evaluateHeaderVerification(CURRENT_HEADER_VERIFICATION_RECEIPT, ART, exp)
        .defects,
    ).toEqual(['RECEIPT_ABSENT']);
  });

  it('BP-OPS-READINESS-001 US-26.8: readiness is derived from the exact artifact evidence and a forged RESTORE receipt or missing alert owner denies it', () => {
    expect(operationalReadinessLabel(input())).toEqual({
      label: 'RELEASE_READY',
      missing: [],
    });
    const forged = operationalReadinessLabel(
      input({
        receipts: [
          ...receipts(),
          { kind: 'RESTORE', artifactDigest: ART, verified: true },
        ],
        restore: { drill: null, backupId: null },
      }),
    );
    expect(forged.label).toBe('NOT_RELEASE_READY');
    expect(forged.missing).toContain('restore:DRILL_ABSENT');
    const unrouted = operationalReadinessLabel(input({ alertRouting: {} }));
    expect(unrouted.missing).toContain(`alert-owner:${OPS_ALERT_KINDS[0]}`);
    expect(
      operationalReadinessLabel(
        input({ headers: { receipt: null, expectations: exp } }),
      ).missing,
    ).toContain('headers:RECEIPT_ABSENT');
  });
});
