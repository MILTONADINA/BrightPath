/**
 * Feature 26 US-26.8 — Operational readiness is proved on the exact
 * artifact, not inferred from green components. Composes FR-024 / FR-025
 * (release-readiness.policy) with FR-026 (restore proof, alerts, headers),
 * FR-020 (evidence gate), FR-021 (residency) and FR-004 (job lease).
 */
import {
  buildFixtureActors,
  FIXTURE_INSTANCES,
} from '../fixtures/two-tenant-sibling-school.fixture';
import { claimableResidency } from './compliance-claim.policy';
import { EvidenceRecord, evaluateEvidenceGate } from './evidence-gate.policy';
import { LeaseRow, completionWon, decideClaim } from './job-lease.policy';
import {
  AlertRouting,
  CURRENT_HEADER_VERIFICATION_RECEIPT,
  HeaderVerificationReceipt,
  OPS_ALERT_KINDS,
  OperationalReadinessInput,
  TARGET_PATH_CLASSES,
  callbackAuthFailureAlert,
  deploymentProposalDefects,
  evaluateUserSuccessClaim,
  indeterminatePaymentAlert,
  operationalReadinessLabel,
  providerOutageAlert,
  queueDelayAlert,
  restoreCorruptionAlert,
  topologyEnablement,
} from './ops-alert.policy';
import { completeDefinition } from './readiness-definition.fixture';
import {
  REQUIRED_RECEIPTS,
  ReleaseReceipt,
  readinessLabel,
} from './release-readiness.policy';
import {
  RestoreDrillReceipt,
  evaluateRestoreProof,
} from './restore-proof.policy';

const def = completeDefinition();
const ARTIFACT = def.artifactDigest;
const dg = (c: string) => `sha256:${c.repeat(64)}`;
const BACKUP = 'backup-exact-1';
const now = new Date('2026-11-12T00:00:00Z');
const routing = Object.fromEntries(
  OPS_ALERT_KINDS.map((k) => [k, `owner-${k.toLowerCase()}`]),
) as AlertRouting;

const drill = (): RestoreDrillReceipt => ({
  drillId: 'drill-26-8',
  artifactDigest: ARTIFACT,
  requestedBackupId: BACKUP,
  restoredBackupId: BACKUP,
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
  counts: [{ countName: 'fixture.rows', expected: 8, observed: 8, bound: 100 }],
  digests: {
    schema: { expected: dg('1'), observed: dg('1') },
    openapi: { expected: dg('2'), observed: dg('2') },
    typescriptProjection: { expected: dg('3'), observed: dg('3') },
    dartProjection: { expected: dg('4'), observed: dg('4') },
  },
});
const edgeReceipt = (): HeaderVerificationReceipt => ({
  artifactDigest: ARTIFACT,
  observedVia: 'VERCEL_EDGE',
  observations: TARGET_PATH_CLASSES.map((pathClass) => ({
    pathClass,
    headers: {
      'cache-control':
        pathClass === 'STATIC' ? 'public, max-age=60' : 'private, no-store',
      'content-security-policy': "default-src 'self'",
      'strict-transport-security': 'max-age=63072000',
    },
  })),
});
const allReceipts = (): ReleaseReceipt[] =>
  REQUIRED_RECEIPTS.filter((k) => k !== 'RESTORE').map((kind) => ({
    kind,
    artifactDigest: ARTIFACT,
    verified: true,
  }));
const input = (
  over: Partial<OperationalReadinessInput> = {},
): OperationalReadinessInput => ({
  definition: def,
  receipts: allReceipts(),
  restore: { drill: drill(), backupId: BACKUP },
  headers: {
    receipt: edgeReceipt(),
    expectations: {
      allowedCorsOrigin: null,
      hstsIncludeSubdomainsEvidenced: false,
    },
  },
  alertRouting: routing,
  ...over,
});

describe('US-26.8 exact-artifact readiness', () => {
  it('the hypothetical fully evidenced artifact is RELEASE_READY', () => {
    expect(operationalReadinessLabel(input())).toEqual({
      label: 'RELEASE_READY',
      missing: [],
    });
  });

  it('today the header receipt is absent (hosting deferred), so release-ready is denied', () => {
    const r = operationalReadinessLabel(
      input({
        headers: {
          receipt: CURRENT_HEADER_VERIFICATION_RECEIPT,
          expectations: {
            allowedCorsOrigin: null,
            hstsIncludeSubdomainsEvidenced: false,
          },
        },
      }),
    );
    expect(r.label).toBe('NOT_RELEASE_READY');
    expect(r.missing).toContain('headers:RECEIPT_ABSENT');
  });

  it('BP-BLUEPRINT-0028-R01-AC-001: a local green artifact without receipts is not release-ready', () => {
    const r = operationalReadinessLabel(
      input({ receipts: [], restore: { drill: null, backupId: null } }),
    );
    expect(r.label).toBe('NOT_RELEASE_READY');
    for (const k of ['SIGNING', 'DOMAIN', 'PROVIDER', 'LEGAL', 'ACTIVATION']) {
      expect(r.missing).toContain(`receipt:${k}`);
    }
    expect(r.missing).toContain('restore:DRILL_ABSENT');
  });

  it('BP-BLUEPRINT-0075-R01-AC-001: a caller-supplied RESTORE receipt cannot replace the restore proof', () => {
    const forged: ReleaseReceipt = {
      kind: 'RESTORE',
      artifactDigest: ARTIFACT,
      verified: true,
    };
    const r = operationalReadinessLabel(
      input({
        receipts: [...allReceipts(), forged],
        restore: { drill: null, backupId: null },
      }),
    );
    expect(r.label).toBe('NOT_RELEASE_READY');
    expect(r.missing).toEqual(
      expect.arrayContaining(['receipt:RESTORE', 'restore:DRILL_ABSENT']),
    );
  });

  it('BP-BLUEPRINT-0075-R01-AC-001: provider job success with no application recovery fails', () => {
    const r = operationalReadinessLabel(
      input({
        restore: {
          drill: { ...drill(), reads: [], writes: [] },
          backupId: BACKUP,
        },
      }),
    );
    expect(r.label).toBe('NOT_RELEASE_READY');
    expect(r.missing).toEqual(
      expect.arrayContaining([
        'restore:NO_APPLICATION_READ',
        'restore:NO_APPLICATION_WRITE',
      ]),
    );
  });

  it('a restore of another backup fails', () => {
    const r = operationalReadinessLabel(
      input({ restore: { drill: drill(), backupId: 'backup-other' } }),
    );
    expect(r.missing).toContain('restore:BACKUP_ID_MISMATCH');
  });

  it('every alert kind needs a profile owner', () => {
    const r = operationalReadinessLabel(input({ alertRouting: {} }));
    expect(r.missing).toEqual(
      expect.arrayContaining(OPS_ALERT_KINDS.map((k) => `alert-owner:${k}`)),
    );
  });

  it('BP-BLUEPRINT-0027-R01-AC-001: queue delay, provider outage and restore corruption all alert, redacted', () => {
    const bad = evaluateRestoreProof(
      { ...drill(), restoredBackupId: 'backup-older' },
      { artifactDigest: ARTIFACT, backupId: BACKUP },
    );
    const alerts = [
      queueDelayAlert('outbox', 600, 300, routing),
      providerOutageAlert('PAYMENT', 'HTTP_5XX', 10, 3, routing),
      restoreCorruptionAlert(bad, routing),
    ];
    expect(alerts.map((a) => a?.kind)).toEqual([
      'QUEUE_DELAY',
      'PROVIDER_OUTAGE',
      'RESTORE_CORRUPTION',
    ]);
    for (const a of alerts) {
      expect(a?.owner).toBeTruthy();
      expect(JSON.stringify(a)).not.toMatch(/tenant|school|principal|backup-/);
    }
  });

  it('BP-BLUEPRINT-0280-R02-AC-001: indeterminate payment and callback-auth failure raise two distinct owned alerts', () => {
    const pay = indeterminatePaymentAlert('SANDBOX', 900, 300, routing);
    const cb = callbackAuthFailureAlert(
      'PAYMENT',
      'SIGNATURE_INVALID',
      'SANDBOX',
      routing,
    );
    expect(pay?.kind).not.toBe(cb.kind);
    expect(pay?.owner).toBeTruthy();
    expect(cb.owner).toBeTruthy();
    expect(pay?.owner).not.toBe(cb.owner);
  });

  it('BP-BLUEPRINT-0280-R02-AC-001: a sandbox or green UI cannot yield a live settlement readiness receipt', () => {
    const sandbox: EvidenceRecord = {
      requirementId: 'settlement-live',
      kind: 'PROVIDER',
      environment: 'SANDBOX',
      validFrom: new Date('2026-01-01T00:00:00Z'),
      validUntil: null,
      verified: true,
      healthy: true,
      revoked: false,
      subject: 'merchant-1',
    };
    const g = evaluateEvidenceGate(
      'payment.settle',
      [
        {
          requirementId: 'settlement-live',
          kind: 'PROVIDER',
          subject: 'merchant-1',
        },
      ],
      [sandbox],
      now,
    );
    expect(g.newEffectsAllowed).toBe(false);
    expect(g.defects[0].defect).toBe('SANDBOX_ONLY');
  });

  it('BP-BLUEPRINT-0379-R01-AC-001: green component tests cannot claim user success', () => {
    const base = {
      artifactDigest: ARTIFACT,
      environment: 'STAGING' as const,
      componentTestsGreen: true,
      deployedJourneySynthetics: [],
      approvedOutcomeSignals: [],
      rollbackRehearsalReceiptId: null,
      observationWindowCompletedHours: 0,
    };
    const rejected = evaluateUserSuccessClaim(base, def);
    expect(rejected.accepted).toBe(false);
    expect(rejected.defects).toEqual(
      expect.arrayContaining([
        'SYNTHETIC_MISSING:attendance.mark',
        'OUTCOME_SIGNALS_MISSING',
        'ROLLBACK_REHEARSAL_MISSING',
        'OBSERVATION_WINDOW_INCOMPLETE',
      ]),
    );
    const accepted = evaluateUserSuccessClaim(
      {
        ...base,
        deployedJourneySynthetics: [
          {
            journeyId: 'attendance.mark',
            artifactDigest: ARTIFACT,
            passed: true,
          },
        ],
        approvedOutcomeSignals: ['attendance.committed'],
        rollbackRehearsalReceiptId: 'rb-1',
        observationWindowCompletedHours: def.observationWindowHours,
      },
      def,
    );
    expect(accepted).toMatchObject({
      accepted: true,
      supportedEnvironment: 'STAGING',
    });
  });

  it('BP-BLUEPRINT-0013-R02-AC-001: an artifact proposal missing project/team/plan/origin/region/cron evidence is rejected', () => {
    const defects = deploymentProposalDefects({
      project: null,
      team: 'team-1',
      plan: null,
      origin: '*',
      region: null,
      cronLimit: null,
      tls: {
        hostnameConfigured: true,
        certificateChainVerified: false,
        ownershipChallengePassed: false,
      },
    });
    expect(defects).toEqual([
      'project',
      'plan',
      'origin',
      'region',
      'cronLimit',
      'TLS_OWNERSHIP_NOT_PROVED',
    ]);
  });

  it('BP-BLUEPRINT-0014-R01-AC-001: a dedicated-tenant proposal lacking evidence does not become an enabled topology', () => {
    expect(
      topologyEnablement({
        kind: 'DEDICATED_TENANT',
        consistencyEvidenceId: null,
        dataFlowEvidenceId: null,
        failoverEvidenceId: null,
        restoreEvidenceId: null,
        legalMatrixEntryResolved: false,
      }).enabled,
    ).toBe(false);
  });

  it('BP-BLUEPRINT-0094-R02-AC-001: data_region alone changes no residency claim', () => {
    expect(
      claimableResidency('eu-west-1', {
        migratedRegion: 'af-south-1',
        receiptId: 'mig-1',
      }),
    ).toBeNull();
  });

  it('BP-BLUEPRINT-0012-R01-AC-001: a job claimed on instance A is reconciled on instance B after A ends', () => {
    expect(FIXTURE_INSTANCES).toEqual(['instance-a', 'instance-b']);
    const claimedByA: LeaseRow = {
      id: 'job-1',
      generation: 1,
      claimedBy: FIXTURE_INSTANCES[0],
      leaseExpiresAt: new Date('2026-11-11T23:59:00Z'),
      status: 'CLAIMED',
    };
    expect(decideClaim(claimedByA, now)).toEqual({
      claim: true,
      nextGeneration: 2,
    });
    expect(completionWon(1)).toBe(true);
    expect(completionWon(0)).toBe(false);
  });

  it('BP-GATE-AC-001 (BP-OPS-READINESS-001): an operations evidence defect blocks only the dependent capability', () => {
    expect(buildFixtureActors().REVOKED.revoked).toBe(true);
    const ops = evaluateEvidenceGate(
      'backup.restore.enable',
      [{ requirementId: 'restore-drill', kind: 'OPERATIONS', subject: 'ops' }],
      [],
      now,
    );
    expect(ops).toMatchObject({
      newEffectsAllowed: false,
      reconciliationAllowed: true,
    });
    const base = readinessLabel(def, [
      ...allReceipts(),
      { kind: 'RESTORE', artifactDigest: ARTIFACT, verified: true },
    ]);
    expect(base.label).toBe('RELEASE_READY'); // FR-025 alone trusts the receipt...
    expect(
      operationalReadinessLabel(
        input({ restore: { drill: null, backupId: null } }),
      ).label,
    ).toBe(
      'NOT_RELEASE_READY', // ...FR-026 composition does not.
    );
  });
});
