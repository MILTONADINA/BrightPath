import {
  evaluateScanResult,
  type SecurityScanResult,
} from './graph-security-operations-incidents-policy-helper';

const ALLOWLIST = {
  id: 'dast-staging',
  origins: ['https://staging.example.test'],
};
const GOOD: SecurityScanResult = {
  scanner: 'zap',
  target: 'https://staging.example.test/',
  exitStatus: 0,
  exitSuppressed: false,
  reportExists: true,
  reportBytes: 2048,
  parsedFindingCount: 0,
  scannedTargets: ['https://staging.example.test'],
  reportDigest: 'sha256:report',
  artifactDigest: 'sha256:artifact',
};

const reasonsFor = (patch: Partial<SecurityScanResult>) =>
  evaluateScanResult({ ...GOOD, ...patch }, ALLOWLIST);

describe('FR-007 a security scan passes only on a captured, parsed result for an allowlisted target', () => {
  it('FR-007 a complete parsed result for the allowlisted target is the only passing shape', () => {
    expect(evaluateScanResult(GOOD, ALLOWLIST)).toMatchObject({
      verdict: 'PASSED',
      allowlistId: 'dast-staging',
      findingCount: 0,
      reasons: [],
    });
  });

  it('FR-007 an empty, unparsed or missing report never passes, even with exit 0', () => {
    for (const [patch, reason] of [
      [{ reportExists: false }, 'report_missing'],
      [{ reportBytes: 0 }, 'report_empty'],
      [{ parsedFindingCount: null }, 'report_unparsed'],
      [{ scannedTargets: [] }, 'target_not_scanned'],
    ] as const) {
      const verdict = reasonsFor(patch as Partial<SecurityScanResult>);
      expect(verdict.verdict).toBe('FAILED');
      expect(verdict.reasons).toContain(reason);
    }
  });

  it('FR-007 an unbound result (no report or artifact digest) cannot be cited by a release', () => {
    expect(reasonsFor({ reportDigest: null }).reasons).toContain(
      'report_digest_missing',
    );
    expect(reasonsFor({ artifactDigest: null }).reasons).toContain(
      'artifact_digest_missing',
    );
  });
});
