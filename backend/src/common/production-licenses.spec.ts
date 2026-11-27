import {
  compareOverrides,
  evaluateExceptionRegister,
  evaluateScannerEvidence,
  evaluateSupplyChainGate,
  type ScannerEvidence,
} from './production-licenses.helper';

const NOW = new Date('2026-11-10T12:00:00Z');
const evidence = (over: Partial<ScannerEvidence> = {}): ScannerEvidence => ({
  scanner: 'license-checker',
  target_present: true,
  exit_status: 'OK',
  population_count: 900,
  findings: [],
  threshold: 'HIGH',
  ...over,
});

describe('production licenses and supply-chain gate (feature 80)', () => {
  it('rejects a removed scanner target and an expired exception instead of printing a concealed success', () => {
    expect(
      evaluateScannerEvidence(evidence({ target_present: false }), [], NOW),
    ).toEqual({
      pass: false,
      rule: 'TARGET_MISSING',
      detail: 'license-checker',
    });
    const expired = {
      finding_id: 'GPL-1',
      owner: 'ops',
      compensation: 'x',
      expires_at: new Date('2026-11-10T11:59:59Z'),
    };
    expect(evaluateScannerEvidence(evidence(), [expired], NOW)).toMatchObject({
      pass: false,
      rule: 'EXCEPTION_EXPIRED',
    });
  });

  it('FR-012 a scanner error or a zero population fails', () => {
    expect(
      evaluateScannerEvidence(evidence({ exit_status: 'ERROR' }), [], NOW),
    ).toMatchObject({ rule: 'SCANNER_ERROR' });
    expect(
      evaluateScannerEvidence(evidence({ population_count: 0 }), [], NOW),
    ).toMatchObject({ rule: 'ZERO_POPULATION' });
    expect(evaluateSupplyChainGate([], [], NOW)).toMatchObject({
      pass: false,
      rule: 'ZERO_POPULATION',
    });
  });

  it('FR-011 findings at the threshold fail unless a live, owned, compensated exception covers them', () => {
    const high = evidence({
      findings: [
        { id: 'GHSA-1', severity: 'HIGH' },
        { id: 'GHSA-2', severity: 'LOW' },
      ],
    });
    expect(evaluateScannerEvidence(high, [], NOW)).toMatchObject({
      rule: 'FINDING_ABOVE_THRESHOLD',
      detail: 'license-checker:GHSA-1',
    });
    const live = {
      finding_id: 'GHSA-1',
      owner: 'ops',
      compensation: 'not reachable',
      expires_at: new Date('2026-12-01'),
    };
    expect(evaluateScannerEvidence(high, [live], NOW)).toEqual({
      pass: true,
      population: 900,
    });
    expect(
      evaluateExceptionRegister([{ ...live, owner: ' ' }], NOW),
    ).toMatchObject({ rule: 'EXCEPTION_INVALID' });
    expect(
      evaluateExceptionRegister([{ ...live, expires_at: null }], NOW),
    ).toMatchObject({ rule: 'EXCEPTION_INVALID' });
  });

  it('US-80.3 one failing scanner fails the whole gate', () => {
    expect(
      evaluateSupplyChainGate(
        [evidence(), evidence({ scanner: 'gitleaks', population_count: 0 })],
        [],
        NOW,
      ),
    ).toMatchObject({
      pass: false,
      rule: 'ZERO_POPULATION',
      detail: 'gitleaks',
    });
    expect(
      evaluateSupplyChainGate(
        [evidence(), evidence({ scanner: 'semgrep' })],
        [],
        NOW,
      ),
    ).toEqual({ pass: true, population: 1800 });
  });

  it('FR-021 a security override pinned differently in two manifests fails', () => {
    expect(
      compareOverrides({
        'package.json': { qs: '6.16.1' },
        'backend/package.json': { qs: '6.16.0' },
      }),
    ).toMatchObject({
      pass: false,
      rule: 'OVERRIDE_MISMATCH',
    });
    expect(
      compareOverrides({
        'package.json': { qs: '6.16.1' },
        'backend/package.json': { qs: '6.16.1' },
      }),
    ).toEqual({ pass: true, population: 2 });
    expect(compareOverrides({})).toMatchObject({
      pass: false,
      rule: 'ZERO_POPULATION',
    });
  });
});
