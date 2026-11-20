import {
  evaluateReleaseSecurity,
  evaluateScanResult,
  type ReleaseSecurityInput,
  type SecurityScanResult,
  type ThreatException,
} from './graph-security-operations-incidents-policy-helper';

const ALLOW = { id: 'dast-staging', origins: ['https://staging.example.test'] };
const GOOD: SecurityScanResult = {
  scanner: 'zap',
  target: 'https://staging.example.test/app',
  exitStatus: 0,
  exitSuppressed: false,
  reportExists: true,
  reportBytes: 4096,
  parsedFindingCount: 0,
  scannedTargets: ['https://staging.example.test'],
  reportDigest: 'sha256:rep',
  artifactDigest: 'sha256:art',
};
const scan = (patch: Partial<SecurityScanResult>, allow = ALLOW) =>
  evaluateScanResult({ ...GOOD, ...patch }, allow);

describe('BP-BLUEPRINT-0438-001 FR-007 a security scan cannot pass on nothing', () => {
  it('BP-BLUEPRINT-0438-001 FR-007 a missing, blank, malformed or non-http target is FAILED even when a report file exists', () => {
    expect(scan({ target: undefined }).reasons).toContain('missing_target');
    expect(scan({ target: null }).reasons).toContain('missing_target');
    expect(scan({ target: '   ' }).reasons).toContain('missing_target');
    expect(scan({ target: 'not a url' }).reasons).toContain('invalid_target');
    expect(scan({ target: 'ftp://staging.example.test' }).reasons).toContain(
      'invalid_target',
    );
    for (const t of [undefined, null, '', 'zzz']) {
      const v = scan({ target: t as never });
      expect(v.verdict).toBe('FAILED');
    }
    expect(GOOD.reportExists && GOOD.reportBytes > 0).toBe(true);
  });

  it('BP-BLUEPRINT-0438-001 FR-007 an unreadable, empty or unparsed result and a suppressed or unknown or non-zero exit all yield FAILED', () => {
    const cases: [Partial<SecurityScanResult>, string][] = [
      [{ reportExists: false }, 'report_missing'],
      [{ reportBytes: 0 }, 'report_empty'],
      [{ parsedFindingCount: null }, 'report_unparsed'],
      [{ exitStatus: null }, 'exit_status_missing'],
      [{ exitStatus: 2 }, 'nonzero_exit'],
      [{ exitSuppressed: true }, 'exit_suppressed'],
      [
        { scannedTargets: ['https://elsewhere.example.test'] },
        'target_not_scanned',
      ],
    ];
    for (const [patch, reason] of cases) {
      const v = scan(patch);
      expect(v.verdict).toBe('FAILED');
      expect(v.reasons).toContain(reason);
    }
  });

  it('BP-BLUEPRINT-0438-001 FR-007 active DAST may target only an explicit allowlisted non-production origin', () => {
    expect(scan({ target: 'https://prod.example.test/' }).reasons).toContain(
      'target_not_allowlisted',
    );
    expect(scan({ target: 'http://staging.example.test/' }).reasons).toContain(
      'target_not_allowlisted',
    );
    expect(evaluateScanResult(GOOD, null).reasons).toContain(
      'target_not_allowlisted',
    );
    expect(evaluateScanResult(GOOD, { id: 'empty', origins: [] }).verdict).toBe(
      'FAILED',
    );
    expect(evaluateScanResult(GOOD, ALLOW)).toMatchObject({
      verdict: 'PASSED',
      allowlistId: 'dast-staging',
      reasons: [],
      findingCount: 0,
    });
  });
});

const NOW = new Date('2026-11-10T12:00:00.000Z');
const passedScan = evaluateScanResult(GOOD, ALLOW);
const exception = (patch: Partial<ThreatException> = {}): ThreatException => ({
  exceptionId: 'ex-1',
  decisionId: 'd-1',
  artifactDigest: 'sha256:art',
  profileId: 'FIRST_SCHOOL_PORTAL_V1',
  ownerRef: 'owner-1',
  ownerActive: true,
  expiresAt: new Date(NOW.getTime() + 86_400_000),
  recoveryProofRef: 'proof-1',
  ...patch,
});
const release = (
  patch: Partial<ReleaseSecurityInput> = {},
): ReleaseSecurityInput => ({
  artifactDigest: 'sha256:art',
  profileId: 'FIRST_SCHOOL_PORTAL_V1',
  decisions: [
    {
      decisionId: 'd-1',
      severity: 'CRITICAL',
      kind: 'THREAT',
      resolution: 'EXCEPTED',
    },
  ],
  exceptions: [exception()],
  controls: [{ controlId: 'c-1', mutationProofRef: 'mp-1' }],
  signals: [{ signalId: 's-1', available: true }],
  recoveryPaths: [{ pathId: 'r-1', ownerRef: 'owner-1', available: true }],
  scans: [passedScan],
  required: {
    controlIds: ['c-1'],
    signalIds: ['s-1'],
    recoveryPathIds: ['r-1'],
    scanners: ['zap'],
  },
  now: NOW,
  ...patch,
});
const codes = (patch: Partial<ReleaseSecurityInput>) =>
  evaluateReleaseSecurity(release(patch)).reasons.map((r) => r.code);

describe('BP-BLUEPRINT-0440-001 FR-008 release of the exact artifact and profile is blocked on unresolved security facts', () => {
  it('BP-BLUEPRINT-0440-001 FR-008 a fully owned, proven, available record is the only ELIGIBLE shape and binds digest and profile', () => {
    expect(evaluateReleaseSecurity(release())).toEqual({
      artifactDigest: 'sha256:art',
      profileId: 'FIRST_SCHOOL_PORTAL_V1',
      verdict: 'ELIGIBLE',
      reasons: [],
    });
  });

  it('BP-BLUEPRINT-0440-001 FR-008 an unresolved critical threat or privacy decision blocks, while a resolved or non-critical one does not', () => {
    const unresolved = (kind: 'THREAT' | 'PRIVACY') => [
      {
        decisionId: 'd-9',
        severity: 'CRITICAL' as const,
        kind,
        resolution: 'UNRESOLVED' as const,
      },
    ];
    expect(codes({ decisions: unresolved('THREAT') })).toContain(
      'decision_unresolved',
    );
    expect(codes({ decisions: unresolved('PRIVACY') })).toContain(
      'decision_unresolved',
    );
    expect(
      codes({
        decisions: [
          {
            decisionId: 'd-2',
            severity: 'HIGH',
            kind: 'THREAT',
            resolution: 'UNRESOLVED',
          },
        ],
      }),
    ).toEqual([]);
    expect(
      codes({
        decisions: [
          {
            decisionId: 'd-2',
            severity: 'CRITICAL',
            kind: 'THREAT',
            resolution: 'RESOLVED',
          },
        ],
      }),
    ).toEqual([]);
  });

  it('BP-BLUEPRINT-0440-001 FR-008 an exception without a named active owner, recovery proof, current expiry or matching digest and profile blocks', () => {
    expect(codes({ exceptions: [exception({ ownerRef: null })] })).toContain(
      'exception_unowned',
    );
    expect(
      codes({ exceptions: [exception({ ownerActive: false })] }),
    ).toContain('exception_unowned');
    expect(
      codes({ exceptions: [exception({ recoveryProofRef: null })] }),
    ).toContain('exception_recovery_proof_missing');
    expect(codes({ exceptions: [exception({ expiresAt: NOW })] })).toContain(
      'exception_expired',
    );
    expect(
      codes({ exceptions: [exception({ artifactDigest: 'sha256:other' })] }),
    ).toContain('exception_missing');
    expect(
      codes({ exceptions: [exception({ profileId: 'OTHER' })] }),
    ).toContain('exception_missing');
    expect(codes({ exceptions: [] })).toContain('exception_missing');
  });

  it('BP-BLUEPRINT-0440-001 FR-008 a control without mutation proof or an unavailable signal or recovery path blocks and absence never reads healthy', () => {
    expect(
      codes({ controls: [{ controlId: 'c-1', mutationProofRef: null }] }),
    ).toContain('mutation_proof_missing');
    expect(
      codes({ signals: [{ signalId: 's-1', available: false }] }),
    ).toContain('signal_unavailable');
    expect(
      codes({
        recoveryPaths: [{ pathId: 'r-1', ownerRef: 'o', available: false }],
      }),
    ).toContain('recovery_path_unavailable');
    expect(
      codes({
        recoveryPaths: [{ pathId: 'r-1', ownerRef: null, available: true }],
      }),
    ).toContain('recovery_path_unowned');
    expect(codes({ controls: [] })).toContain('control_missing');
    expect(codes({ signals: [] })).toContain('signal_missing');
    expect(codes({ recoveryPaths: [] })).toContain('recovery_path_missing');
    expect(
      codes({
        required: {
          controlIds: [],
          signalIds: [],
          recoveryPathIds: [],
          scanners: [],
        },
      }),
    ).toContain('requirements_missing');
  });

  it('BP-BLUEPRINT-0440-001 FR-008 completion binds the artifact digest and profile: no digest, no profile, a failed scan or another artifact scan blocks', () => {
    expect(
      evaluateReleaseSecurity(release({ artifactDigest: '' })).verdict,
    ).toBe('BLOCKED');
    expect(codes({ artifactDigest: undefined })).toContain(
      'artifact_digest_missing',
    );
    expect(codes({ profileId: null })).toContain('profile_missing');
    expect(codes({ scans: [scan({ exitSuppressed: true })] })).toContain(
      'scan_failed',
    );
    expect(
      codes({
        scans: [
          evaluateScanResult(
            { ...GOOD, artifactDigest: 'sha256:other' },
            ALLOW,
          ),
        ],
      }),
    ).toContain('scan_artifact_mismatch');
    expect(codes({ scans: [] })).toContain('scan_missing');
  });
});
