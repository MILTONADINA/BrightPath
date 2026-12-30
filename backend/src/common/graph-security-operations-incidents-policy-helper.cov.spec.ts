// Clause: INV-VERIFY-003 - coverage-completion cases; every verdict is asserted.
import {
  evaluateDeviceSignal,
  evaluateIncidentAccess,
  evaluateRecoveryRehearsal,
  evaluateReleaseSecurity,
  evaluateScanResult,
  resolveNotificationDeadline,
  scrubDeviceStatusFields,
  type IncidentAccessGrant,
  type RecoveryRehearsalReceipt,
  type ReleaseSecurityInput,
  type SecurityScanResult,
} from './graph-security-operations-incidents-policy-helper';

const NOW = new Date('2026-11-10T12:00:00.000Z');
const HOUR = 3_600_000;
const ago = (ms: number) => new Date(NOW.getTime() - ms);
const DIGEST = 'sha256:artifact-a';

describe('security operations incidents policy coverage', () => {
  const receipt: RecoveryRehearsalReceipt = {
    artifactDigest: DIGEST,
    recoveryClass: 'BACKUP_RESTORE',
    scenario: 's',
    failureAt: ago(3 * HOUR),
    lastRecoverablePointAt: ago(5 * HOUR),
    serviceRestoredAt: ago(2 * HOUR),
    recordedAt: ago(HOUR),
    effectsReconciled: 1,
    effectsReissued: 0,
    evidenceRef: 'evidence://d',
    realArtifact: true,
    signalRef: 'sig',
    runbookRef: 'rb',
  };
  const ctx = { artifactDigest: DIGEST, now: NOW, heartbeatAt: ago(HOUR) };
  const targets = { rtoSeconds: 4 * 3600, rpoSeconds: 24 * 3600 };

  it.each([
    [{ artifactDigest: '' }, 'missing_artifact_digest'],
    [{ realArtifact: false }, 'synthetic_artifact'],
    [{ evidenceRef: '' }, 'missing_evidence'],
    [{ signalRef: null }, 'missing_signal'],
    [{ runbookRef: null }, 'missing_runbook'],
    [{ serviceRestoredAt: ago(4 * HOUR) }, 'inconsistent_instants'],
  ])('refuses a receipt with %j', (patch, reason) => {
    const v = evaluateRecoveryRehearsal({ ...receipt, ...patch }, targets, ctx);
    expect(v.verdict).toBe('UNAVAILABLE');
    expect(v.reasons).toContain(reason);
    expect(v.claimable).toBe(false);
  });

  it('marks missed targets and a red heartbeat', () => {
    const v = evaluateRecoveryRehearsal(
      receipt,
      { rtoSeconds: 10, rpoSeconds: 10 },
      { ...ctx, heartbeatAt: null },
    );
    expect(v.verdict).toBe('MISSED');
    expect(v.reasons).toEqual([
      'rto_exceeded',
      'rpo_exceeded',
      'heartbeat_red',
    ]);
  });

  it('records policy_incomplete for a device policy without a response ref', () => {
    const v = evaluateDeviceSignal({ rooted: true }, {
      policyId: 'p',
      policyVersion: '1',
      falsePositivePath: 'fp',
      recovery: 'r',
      responseRef: '',
    } as never);
    expect(v.policyRefusal).toBe('policy_incomplete');
    expect(v.deny).toBe(false);
    expect(v.response).toBeNull();
  });

  const good: SecurityScanResult = {
    scanner: 'zap',
    target: 'https://staging.example.test/',
    exitStatus: 0,
    exitSuppressed: false,
    reportExists: true,
    reportBytes: 10,
    parsedFindingCount: 0,
    scannedTargets: ['https://staging.example.test'],
    reportDigest: 'sha256:r',
    artifactDigest: DIGEST,
  };
  const allow = { id: 'a', origins: ['https://staging.example.test'] };

  it.each([
    [{ target: 'not a url' }, 'invalid_target'],
    [{ target: 'ftp://staging.example.test' }, 'invalid_target'],
    [{ reportExists: false }, 'report_missing'],
    [{ reportDigest: null }, 'report_digest_missing'],
    [{ artifactDigest: null }, 'artifact_digest_missing'],
  ])('fails a scan with %j', (patch, reason) => {
    const v = evaluateScanResult({ ...good, ...patch }, allow);
    expect(v.verdict).toBe('FAILED');
    expect(v.reasons).toContain(reason);
  });

  it('scopes release security reasons per decision, signal and recovery path', () => {
    const scan = evaluateScanResult(good, allow);
    const input: ReleaseSecurityInput = {
      artifactDigest: DIGEST,
      profileId: 'P',
      decisions: [
        {
          decisionId: 'D-1',
          severity: 'CRITICAL',
          kind: 'THREAT',
          resolution: 'UNRESOLVED',
        },
        {
          decisionId: 'D-2',
          severity: 'CRITICAL',
          kind: 'THREAT',
          resolution: 'EXCEPTED',
        },
        {
          decisionId: 'D-3',
          severity: 'CRITICAL',
          kind: 'PRIVACY',
          resolution: 'EXCEPTED',
        },
        {
          decisionId: 'D-4',
          severity: 'LOW',
          kind: 'THREAT',
          resolution: 'UNRESOLVED',
        },
      ],
      exceptions: [
        {
          exceptionId: 'ex-3',
          decisionId: 'D-3',
          artifactDigest: DIGEST,
          profileId: 'P',
          ownerRef: 'o',
          ownerActive: true,
          expiresAt: ago(HOUR),
          recoveryProofRef: 'proof',
        },
      ],
      controls: [],
      signals: [],
      recoveryPaths: [{ pathId: 'r1', ownerRef: null, available: false }],
      scans: [
        { ...scan, artifactDigest: 'sha256:other' },
        { ...scan, scanner: 'nmap', verdict: 'FAILED' },
      ],
      required: {
        controlIds: [],
        signalIds: [],
        recoveryPathIds: [],
        scanners: [],
      },
      now: NOW,
    };
    const v = evaluateReleaseSecurity(input);
    expect(v.verdict).toBe('BLOCKED');
    expect(v.reasons).toEqual(
      expect.arrayContaining([
        { code: 'requirements_missing', ref: '-' },
        { code: 'decision_unresolved', ref: 'D-1' },
        { code: 'exception_missing', ref: 'D-2' },
        { code: 'exception_expired', ref: 'ex-3' },
        { code: 'recovery_path_unavailable', ref: 'r1' },
        { code: 'recovery_path_unowned', ref: 'r1' },
        { code: 'scan_artifact_mismatch', ref: 'zap' },
        { code: 'scan_failed', ref: 'nmap' },
      ]),
    );
    expect(v.reasons.find((r) => r.ref === 'D-4')).toBeUndefined();
  });

  it('flags missing digest, profile and required records', () => {
    const v = evaluateReleaseSecurity({
      artifactDigest: null,
      profileId: undefined,
      decisions: [],
      exceptions: [],
      controls: [],
      signals: [],
      recoveryPaths: [],
      scans: [],
      required: {
        controlIds: ['c'],
        signalIds: ['s'],
        recoveryPathIds: ['p'],
        scanners: ['z'],
      },
      now: NOW,
    });
    expect(v.reasons.map((r) => r.code)).toEqual([
      'artifact_digest_missing',
      'profile_missing',
      'control_missing',
      'signal_missing',
      'recovery_path_missing',
      'scan_missing',
    ]);
  });

  it('leaves the deadline undecided when the clock origin is unresolved', () => {
    const d = resolveNotificationDeadline({
      policy: {
        policyId: 'jp',
        policyVersion: '1',
        jurisdiction: 'XX',
        dataClasses: ['pii'],
        notifyWithinMinutes: 60,
        approachingWindowMinutes: 10,
        recipients: ['a'],
      },
      dataClass: 'pii',
      harm: 'CONFIRMED',
      clockOriginAt: null,
    });
    expect(d).toMatchObject({
      basis: 'UNDECIDED',
      deadlineAt: null,
      reason: 'clock_origin_unresolved',
    });
  });

  it('requires an exact content scope for school content access', () => {
    const grant: IncidentAccessGrant = {
      grantId: 'g1',
      incidentId: 'inc',
      granteeId: 'h',
      grantedBy: 'admin',
      purposes: ['READ_SCHOOL_CONTENT'],
      contentScope: { tenantId: 't1', organizationId: 'o1' },
      expiresAt: new Date(NOW.getTime() + HOUR),
      revokedAt: null,
    };
    const base = {
      actorId: 'h',
      incidentId: 'inc',
      purpose: 'READ_SCHOOL_CONTENT' as const,
      grants: [grant],
      now: NOW,
    };
    expect(
      evaluateIncidentAccess({
        ...base,
        resourceScope: { tenantId: 't1', organizationId: 'o1' },
      }),
    ).toMatchObject({ allowed: true, denial: null });
    expect(evaluateIncidentAccess({ ...base }).allowed).toBe(false);
    expect(
      evaluateIncidentAccess({
        ...base,
        resourceScope: { tenantId: 't2', organizationId: 'o1' },
      }).denial,
    ).toBe('NOT_FOUND');
    expect(
      evaluateIncidentAccess({
        ...base,
        resourceScope: { tenantId: 't1', organizationId: 'o2' },
      }).allowed,
    ).toBe(false);
    expect(
      evaluateIncidentAccess({
        ...base,
        resourceScope: { tenantId: 't1', organizationId: 'o1' },
        grants: [{ ...grant, contentScope: null }],
      }).allowed,
    ).toBe(false);
  });

  it('keeps non-plain instances by identity while scrubbing plain records', () => {
    const when = new Date(NOW);
    const err = new Error('boom');
    const out = scrubDeviceStatusFields({
      when,
      err,
      rooted: true,
      nested: { ok: 1 },
    });
    expect(out.when).toBe(when);
    expect(out.err).toBe(err);
    expect(out).not.toHaveProperty('rooted');
    expect(out.nested).toEqual({ ok: 1 });
  });
});
