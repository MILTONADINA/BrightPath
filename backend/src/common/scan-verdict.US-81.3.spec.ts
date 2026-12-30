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
  target: 'https://staging.example.test',
  exitStatus: 0,
  exitSuppressed: false,
  reportExists: true,
  reportBytes: 512,
  parsedFindingCount: 0,
  scannedTargets: ['https://staging.example.test'],
  reportDigest: 'sha256:report',
  artifactDigest: 'sha256:artifact',
};

describe('US-81.3 a scanner cannot report success against an empty target or with a suppressed exit', () => {
  it('US-81.3 a blank or absent target stays failed', () => {
    for (const target of ['', undefined]) {
      const verdict = evaluateScanResult({ ...GOOD, target }, ALLOWLIST);
      expect(verdict.verdict).toBe('FAILED');
      expect(verdict.reasons).toContain('missing_target');
    }
  });

  it('US-81.3 a suppressed, missing or non-zero exit stays failed', () => {
    expect(
      evaluateScanResult({ ...GOOD, exitSuppressed: true }, ALLOWLIST).reasons,
    ).toContain('exit_suppressed');
    expect(
      evaluateScanResult({ ...GOOD, exitStatus: null }, ALLOWLIST).reasons,
    ).toContain('exit_status_missing');
    expect(
      evaluateScanResult({ ...GOOD, exitStatus: 2 }, ALLOWLIST).reasons,
    ).toContain('nonzero_exit');
  });

  it('US-81.3 a target outside the allowlist, or no allowlist at all, stays failed', () => {
    expect(
      evaluateScanResult(
        { ...GOOD, target: 'https://prod.example.test' },
        ALLOWLIST,
      ).reasons,
    ).toContain('target_not_allowlisted');
    expect(evaluateScanResult(GOOD, null).verdict).toBe('FAILED');
  });
});
