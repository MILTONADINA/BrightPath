import { ErrorCode } from './errors/error-codes';
import {
  DIAGNOSTICS_ADMISSION_ITEMS,
  DISABLED_DIAGNOSTICS_PROFILE,
  DiagnosticsProfile,
  describeDiagnosticsAdmission,
  evaluateDiagnosticsAdmission,
} from './graph-provider-data-exchange-diagnostics-helper';

const ready = (o: Partial<DiagnosticsProfile> = {}): DiagnosticsProfile => ({
  ...DISABLED_DIAGNOSTICS_PROFILE('production'),
  provider: 'sentry',
  region: 'eu',
  retentionDays: 30,
  approvedBy: 'op-1',
  sampling: 0.1,
  fieldAllowlist: ['exception.type', 'release'],
  admission: Object.fromEntries(
    DIAGNOSTICS_ADMISSION_ITEMS.map((k) => [k, 'ev']),
  ),
  ...o,
});

describe('BP-CRASH-DIAGNOSTICS-001 FR-008 diagnostics admission checklist', () => {
  it('admits a fully evidenced profile', () => {
    expect(evaluateDiagnosticsAdmission(ready())).toMatchObject({
      allowed: true,
      value: { admitted: true },
    });
  });

  it('refuses a DSN-only profile (no evidence at all)', () => {
    const v = evaluateDiagnosticsAdmission(
      DISABLED_DIAGNOSTICS_PROFILE('production'),
    );
    expect(v).toMatchObject({
      allowed: false,
      code: ErrorCode.DIAGNOSTICS_NOT_ADMITTED,
    });
  });

  it('itemises each missing inspection and blocker for the operator', () => {
    const d = describeDiagnosticsAdmission(
      ready({
        admission: { kill_switch: 'ev' },
        approvedBy: null,
        region: null,
      }),
    );
    expect(d.admitted).toBe(false);
    expect(d.missing).toContain('payload_inspected');
    expect(d.missing).not.toContain('kill_switch');
    expect(d.blockers).toEqual(
      expect.arrayContaining(['approver_missing', 'region_missing']),
    );
  });

  it('refuses allowlists naming sensitive fields and bad sampling', () => {
    expect(
      evaluateDiagnosticsAdmission(ready({ fieldAllowlist: ['request.body'] }))
        .allowed,
    ).toBe(false);
    expect(evaluateDiagnosticsAdmission(ready({ sampling: 2 })).allowed).toBe(
      false,
    );
    expect(
      evaluateDiagnosticsAdmission(ready({ retentionDays: 0 })).allowed,
    ).toBe(false);
  });

  it('requires a retention and residency decision', () => {
    expect(
      describeDiagnosticsAdmission(ready({ retentionDays: null })).blockers,
    ).toContain('retention_missing');
  });
});
